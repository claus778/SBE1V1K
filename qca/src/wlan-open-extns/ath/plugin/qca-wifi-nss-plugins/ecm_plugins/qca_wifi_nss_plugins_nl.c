/*
 * Copyright (c) Qualcomm Technologies, Inc. and/or its subsidiaries.
 * SPDX-License-Identifier: ISC
 */

#include <linux/version.h>
#include <linux/types.h>
#include <linux/kthread.h>
#include <linux/kernel.h>
#include <linux/netlink.h>
#include <linux/socket.h>
#include <linux/wireless.h>
#include <net/genetlink.h>
#include <net/netevent.h>
#include <net/sock.h>
#include <nl80211.h>
#include <qca_wifi_nss_plugins.h>
#include <qca_wifi_nss_plugins_ecm.h>
#include <ecm_interface_nl.h>
#include <mac80211/ath/qca-vendor.h>

#define QCA_WIFI_NSS_PLUGINS_NL_GENEL_MESSAGE_SIZE                4096

#define QCA_WIFI_NSS_PLUGINS_NL_QM_TYPE_SCS_REQUEST          0

#define QCA_WIFI_NSS_PLUGINS_NL_QM_SCS_REQ_ADD               0
#define QCA_WIFI_NSS_PLUGINS_NL_QM_SCS_REQ_REMOVE            1
#define QCA_WIFI_NSS_PLUGINS_NL_QM_SCS_REQ_CHANGE            2

/*
 * Wifi event handler structure.
 */
struct qca_wifi_nss_plugins_nl_event {
	struct task_struct *thread;
	struct socket *sock;
	unsigned char *buf;
};

static struct qca_wifi_nss_plugins_nl_event __ewn;

static bool qca_wifi_nss_plugins_nl_attr_valid(const struct nlattr *attr, int len)
{
	return attr && nla_len(attr) == len;
}

/*
 * qca_wifi_nss_plugins_nl_event_rx()
 *	Receive netlink message from socket
 */
static int qca_wifi_nss_plugins_nl_event_rx(struct socket *sock, struct sockaddr_nl *addr, unsigned char *buf, int len)
{
	struct msghdr msg = {};
	struct kvec iov;

	iov.iov_base = buf;
	iov.iov_len  = len;

	msg.msg_flags = 0;
	msg.msg_name  = addr;
	msg.msg_namelen = sizeof(struct sockaddr_nl);
	msg.msg_control = NULL;
	msg.msg_controllen = 0;

	return kernel_recvmsg(sock, &msg, &iov, 1, len, msg.msg_flags);
}

/*
 * qca_wifi_nss_plugins_nl_qos_mgmt_event()
 *	Parse and process qos mgmt events received from Wi-Fi.
 */
static void qca_wifi_nss_plugins_nl_qos_mgmt_event(struct nlmsghdr *nlh)
{
	u8 peer_mac[ETH_ALEN];
	u8 wifi_qm_type;
	int rem_qm_desc;
	struct nlattr *tb_qos_mgmt_desc;
	struct nlattr *tb_qos_mgmt_desc_entry[NL80211_QM_DESC_ATTR_MAX + 1];
	struct nlattr **attrs = NULL;
	int err = 0;
	uint8_t wifi_qm_id;
	uint8_t request_type;
	struct nlattr **tb_qos_mgmt = NULL;

	qca_wifi_nss_plugins_trace("Received NL80211_CMD_QOS_MGMT");

	attrs = (struct nlattr **)kzalloc((sizeof(struct nlattr *) * (NL80211_ATTR_MAX + 1)), GFP_ATOMIC | __GFP_NOWARN);
	if (!attrs) {
		qca_wifi_nss_plugins_warning("%px: Not able to allocate array to parse the events \n", nlh);
		return;
	}

	tb_qos_mgmt = (struct nlattr **)kzalloc((sizeof(struct nlattr *) * (NL80211_ATTR_MAX + 1)), GFP_ATOMIC | __GFP_NOWARN);
	if (!tb_qos_mgmt) {
		qca_wifi_nss_plugins_warning("%px: Not able to allocate array to parse the events \n", nlh);
		kfree(attrs);
		return;
	}

	/*
	 * Parse the top-level nl80211 attributes into attrs
	 */
	err = nla_parse(attrs, NL80211_ATTR_MAX,
			nlmsg_attrdata(nlh, GENL_HDRLEN),
			nlmsg_attrlen(nlh, GENL_HDRLEN), NULL,
			NULL);

	if (err) {
		qca_wifi_nss_plugins_warning("nla_parse failed: %d\n", err);
		goto end;
	}

	if (!attrs[NL80211_ATTR_QOS_MGMT]) {
		qca_wifi_nss_plugins_warning("NL80211_ATTR_QOS_MGMT is NULL: %d\n", err);
		goto end;
	}

	err = nla_parse_nested(tb_qos_mgmt, NL80211_QM_ATTR_MAX,
			 attrs[NL80211_ATTR_QOS_MGMT],
			 NULL, NULL);

	if (err) {
		qca_wifi_nss_plugins_warning("nla_parse_nested failed: %d\n", err);
		goto end;
	}

	if (!qca_wifi_nss_plugins_nl_attr_valid(tb_qos_mgmt[NL80211_QM_ATTR_MAC_ADDR], ETH_ALEN) ||
	    !qca_wifi_nss_plugins_nl_attr_valid(tb_qos_mgmt[NL80211_QM_ATTR_QM_TYPE], sizeof(u8)) ||
	    !tb_qos_mgmt[NL80211_QM_ATTR_DESCRIPTOR_PARAMS]) {
		qca_wifi_nss_plugins_warning("error parsing mac addr, qm_type and descriptor params\n");
		goto end;
	}

	ether_addr_copy(peer_mac, nla_data(tb_qos_mgmt[NL80211_QM_ATTR_MAC_ADDR]));

	wifi_qm_type = nla_get_u8(tb_qos_mgmt[NL80211_QM_ATTR_QM_TYPE]);

	qca_wifi_nss_plugins_trace("peer mac : %pM qm_type : %d\n", peer_mac, wifi_qm_type);

	if (wifi_qm_type != QCA_WIFI_NSS_PLUGINS_NL_QM_TYPE_SCS_REQUEST)
		goto end;

	nla_for_each_nested(tb_qos_mgmt_desc, tb_qos_mgmt[NL80211_QM_ATTR_DESCRIPTOR_PARAMS], rem_qm_desc) {
		err = nla_parse_nested(tb_qos_mgmt_desc_entry, NL80211_QM_DESC_ATTR_MAX, tb_qos_mgmt_desc, NULL, NULL);
		if (err) {
			qca_wifi_nss_plugins_warning("nla_parse_nested failed: %d\n", err);
			goto end;
		}

		/*
		 * Extract QM desc attributes
		 */
		if (!qca_wifi_nss_plugins_nl_attr_valid(tb_qos_mgmt_desc_entry[NL80211_QM_DESC_ATTR_REQUEST_TYPE], sizeof(u8))) {
			qca_wifi_nss_plugins_warning("qm type is NULL\n");
			goto end;
		}

		if (!qca_wifi_nss_plugins_nl_attr_valid(tb_qos_mgmt_desc_entry[NL80211_QM_DESC_ATTR_QM_ID], sizeof(u8))) {
			qca_wifi_nss_plugins_warning("qm id is NULL\n");
			goto end;
		}

		request_type = nla_get_u8(tb_qos_mgmt_desc_entry[NL80211_QM_DESC_ATTR_REQUEST_TYPE]);
		if (request_type == QCA_WIFI_NSS_PLUGINS_NL_QM_SCS_REQ_REMOVE ||
		    request_type == QCA_WIFI_NSS_PLUGINS_NL_QM_SCS_REQ_CHANGE) {
			wifi_qm_id = nla_get_u8(tb_qos_mgmt_desc_entry[NL80211_QM_DESC_ATTR_QM_ID]);
			qca_wifi_nss_plugins_trace("Defunct connections mac : %pM wifi_qm_type : %d wifi_qm_id : %d\n", peer_mac, wifi_qm_type, wifi_qm_id);
			ecm_interface_defunct_qm_connections(&peer_mac[0], wifi_qm_type, wifi_qm_id);
		} else if (request_type == QCA_WIFI_NSS_PLUGINS_NL_QM_SCS_REQ_ADD) {
		/*
		 * TODO: parse 5 tuple and mask from tclass element and defunct based on those
		 */
			ecm_interface_node_connections_defunct_by_mac_addr(&peer_mac[0]);
		}
	}

end:
	kfree(tb_qos_mgmt);
	kfree(attrs);
}

/*
 * qca_wifi_nss_plugins_nl_vendor_cmd_handle()
 *	Parse and process events within the vendor cmd received from Wi-Fi.
 */
static void qca_wifi_nss_plugins_nl_vendor_cmd_handle(struct nlmsghdr *nlh)
{
	struct nlattr **tb, **tb2;
	uint8_t mac[ETH_ALEN];
	u32 subcmd;
	int res, len;
	struct nlattr *data;

	if (nlh->nlmsg_len < nlmsg_msg_size(GENL_HDRLEN)) {
		qca_wifi_nss_plugins_warning("%px: Invalid NL response message header length \n", nlh);
		return;
	}

	tb = (struct nlattr **)kzalloc((sizeof(struct nlattr *) * (NL80211_ATTR_MAX + 1)), GFP_ATOMIC | __GFP_NOWARN);
	if (!tb) {
		qca_wifi_nss_plugins_warning("%px: Not able to allocate array to parse the events \n", nlh);
		return;
	}

	/*
	 * Parse the event coming from Wi-Fi.
	 */
	res = nla_parse(tb, NL80211_ATTR_MAX, nlmsg_attrdata(nlh, GENL_HDRLEN),
			nlmsg_attrlen(nlh, GENL_HDRLEN), NULL, NULL);

	if (res < 0) {
		qca_wifi_nss_plugins_warning("%px: Error in parsing the Wi-Fi event \n", nlh);
		kfree(tb);
		return;
	}

	if (!tb[NL80211_ATTR_VENDOR_DATA] ||
	    !qca_wifi_nss_plugins_nl_attr_valid(tb[NL80211_ATTR_VENDOR_SUBCMD], sizeof(u32))) {
		qca_wifi_nss_plugins_warning("%px: Not able to parse vendor data attribute.\n", nlh);
		goto free_mem;
	}

	subcmd = nla_get_u32(tb[NL80211_ATTR_VENDOR_SUBCMD]);
	qca_wifi_nss_plugins_info("Netlink parsed sub command: %u\n", subcmd);

	switch (subcmd) {
	case QCA_NL80211_VENDOR_SUBCMD_PRI_LINK_MIGRATE:
		/*
		 * Get the mac addr of last primary link and defunct all the connections by mac addr.
		 */
		tb2 = (struct nlattr **) kzalloc((sizeof(struct nlattr *) * (QCA_WLAN_VENDOR_ATTR_PRI_LINK_MIGR_MAX + 1)), GFP_ATOMIC | __GFP_NOWARN);
		if (!tb2) {
			qca_wifi_nss_plugins_warning("%px: Not able to allocate array to parse the events \n", nlh);
			kfree(tb);
			return;
		}

		data = nla_data(tb[NL80211_ATTR_VENDOR_DATA]);
		len = nla_len(tb[NL80211_ATTR_VENDOR_DATA]);
		if (nla_parse(tb2, QCA_WLAN_VENDOR_ATTR_PRI_LINK_MIGR_MAX, (struct nlattr *) data, len, NULL, NULL)) {
			qca_wifi_nss_plugins_warning("%px: Error in parsing the Wi-Fi event \n", nlh);
			kfree(tb2);
			goto free_mem;
		}

		if (!qca_wifi_nss_plugins_nl_attr_valid(tb2[QCA_WLAN_VENDOR_ATTR_PRI_LINK_MIGR_NEW_PRI_LINK_ID], sizeof(u8)) ||
		    !qca_wifi_nss_plugins_nl_attr_valid(tb2[QCA_WLAN_VENDOR_ATTR_PRI_LINK_MIGR_MLD_MAC_ADDR], ETH_ALEN)) {
			kfree(tb2);
			goto free_mem;
		}
		memcpy(mac, nla_data(tb2[QCA_WLAN_VENDOR_ATTR_PRI_LINK_MIGR_MLD_MAC_ADDR]), ETH_ALEN);
		ecm_interface_node_connections_defunct_by_mac_addr((uint8_t *)mac);
		qca_wifi_nss_plugins_info("Deleted all entries corresponding to mac: %pM new link id: %u\n", mac,
				nla_get_u8(tb2[QCA_WLAN_VENDOR_ATTR_PRI_LINK_MIGR_NEW_PRI_LINK_ID]));
		kfree(tb2);
		break;

	case QCA_NL80211_VENDOR_SUBCMD_SCS_RULE_CONFIG:
		tb2 = (struct nlattr **) kzalloc((sizeof(struct nlattr *) * (QCA_WLAN_VENDOR_ATTR_SCS_RULE_CONFIG_MAX + 1)), GFP_ATOMIC | __GFP_NOWARN);
		if (!tb2) {
			qca_wifi_nss_plugins_warning("%px: Not able to allocate array to parse the events \n", nlh);
			kfree(tb);
			return;
		}

		data = nla_data(tb[NL80211_ATTR_VENDOR_DATA]);
		len = nla_len(tb[NL80211_ATTR_VENDOR_DATA]);
		if (nla_parse(tb2, QCA_WLAN_VENDOR_ATTR_SCS_RULE_CONFIG_MAX, (struct nlattr *) data, len, NULL, NULL)) {
			qca_wifi_nss_plugins_warning("%px: Error in parsing the Wi-Fi event \n", nlh);
			kfree(tb2);
			goto free_mem;
		}

		if (!qca_wifi_nss_plugins_nl_attr_valid(tb2[QCA_WLAN_VENDOR_ATTR_SCS_RULE_CONFIG_DST_MAC_ADDR], ETH_ALEN)) {
			kfree(tb2);
			goto free_mem;
		}
		memcpy(mac, nla_data(tb2[QCA_WLAN_VENDOR_ATTR_SCS_RULE_CONFIG_DST_MAC_ADDR]), ETH_ALEN);
		ecm_interface_node_connections_defunct_by_mac_addr((uint8_t *)mac);
		qca_wifi_nss_plugins_info("Deleted all entries corresponding to mac: %pM\n", mac);
		kfree(tb2);
		break;

	default:
		qca_wifi_nss_plugins_info("Netlink parsed sub command: %u\n", subcmd);
		break;
	}
free_mem:
	kfree(tb);
}

/*
 * qca_wifi_nss_plugins_nl_process_link_events()
 *	Parse and process link add / delete events received from Wi-Fi.
 */
static void qca_wifi_nss_plugins_nl_process_link_events(struct nlmsghdr *nlh, int cmd)
{
	struct nlattr **tb;
	uint8_t mac[ETH_ALEN];
	int res;

	if (nlh->nlmsg_len < nlmsg_msg_size(GENL_HDRLEN)) {
		qca_wifi_nss_plugins_warning("%px: Invalid NL response message header length \n", nlh);
		return;
	}

	tb = (struct nlattr **)kzalloc((sizeof(struct nlattr *) * (NL80211_ATTR_MAX + 1)), GFP_ATOMIC | __GFP_NOWARN);
	if (!tb) {
		qca_wifi_nss_plugins_warning("%px: Not able to allocate array to parse the events \n", nlh);
		return;
	}

	/*
	 * Parse the event coming from Wi-Fi.
	 */
	res = nla_parse(tb, NL80211_ATTR_MAX, nlmsg_attrdata(nlh, GENL_HDRLEN),
			nlmsg_attrlen(nlh, GENL_HDRLEN), NULL, NULL);

	if (res < 0) {
		qca_wifi_nss_plugins_warning("%px: Error in parsing the Wi-Fi event \n", nlh);
		kfree(tb);
		return;
	}

	/*
	 * Get the MAC address of the peer and process the event.
	 */
	if (qca_wifi_nss_plugins_nl_attr_valid(tb[NL80211_ATTR_MAC], ETH_ALEN)) {
		ether_addr_copy(mac, nla_data(tb[NL80211_ATTR_MAC]));

		if (cmd == NL80211_CMD_NEW_STATION) {
			qca_wifi_nss_plugins_info("STA %pM joining\n", (uint8_t *)mac);
			ecm_interface_node_connections_defunct_by_type_sta_join((uint8_t *)mac);
		}

		if (cmd == NL80211_CMD_DEL_STATION) {
			qca_wifi_nss_plugins_info("STA %pM leaving\n", (uint8_t *)mac);
			ecm_interface_node_connections_defunct_by_mac_addr((uint8_t *)mac);
		}
	}

	kfree(tb);
}

/*
 * qca_wifi_nss_plugins_nl_event_handler()
 *	Netlink event handler
 */
static int qca_wifi_nss_plugins_nl_event_handler(void *buf, int len)
{
	struct nlmsghdr *nlh;
	struct genlmsghdr *hdr;
	int left;

	nlh = (struct nlmsghdr *)buf;
	left = len;

	/*
	 * Check the command type and parse the message accordingly.
	 */
	while (NLMSG_OK(nlh, left)) {
		if (nlh->nlmsg_len < nlmsg_msg_size(GENL_HDRLEN))
			return -EINVAL;

		hdr = NLMSG_DATA(nlh);

		switch (hdr->cmd) {
		case NL80211_CMD_NEW_STATION:
		case NL80211_CMD_DEL_STATION:
			qca_wifi_nss_plugins_nl_process_link_events(nlh, hdr->cmd);
			break;

		case NL80211_CMD_QOS_MGMT:
			qca_wifi_nss_plugins_nl_qos_mgmt_event(nlh);
			break;

		case NL80211_CMD_VENDOR:
			qca_wifi_nss_plugins_nl_vendor_cmd_handle(nlh);
			break;

		}

		nlh = NLMSG_NEXT(nlh, left);
	}

	return 0;
}

/*
 * qca_wifi_nss_plugins_nl_genl_ctrl_response()
 *	Parse and process the generic control family response message,
 *	get the mcast id of MLME/Vendor mcast group of nl80211 family and
 *	set the membership of the mcast group to the given socket.
 */
static bool qca_wifi_nss_plugins_nl_genl_ctrl_response(struct nlmsghdr *nlh, struct socket *sock)
{
	struct nlattr *tb[CTRL_ATTR_MAX+1];
	struct nlattr *mcgrp;
	char data[16];
	bool joined_vendor = false, joined_mlme = false;
	int mcast_id;
	int res = -1;
	int i;

	if (nlh->nlmsg_len < nlmsg_msg_size(GENL_HDRLEN)) {
		qca_wifi_nss_plugins_warning("%px: Invalid NL response message header length \n", nlh);
		return false;
	}

	res = nla_parse(tb, CTRL_ATTR_MAX, nlmsg_attrdata(nlh, GENL_HDRLEN),
			nlmsg_attrlen(nlh, GENL_HDRLEN), NULL, NULL);
	if (res < 0) {
		qca_wifi_nss_plugins_warning("%px: Error in parsing NL message %d err\n", nlh, res);
		return false;
	}

	/*
	 * Get the family ID for nl80211 family.
	 */
	if (!qca_wifi_nss_plugins_nl_attr_valid(tb[CTRL_ATTR_FAMILY_ID], sizeof(u16))) {
		qca_wifi_nss_plugins_info("%px: Failed to get the family ID of nl80211 \n", nlh);
		return false;
	}

	if (!tb[CTRL_ATTR_MCAST_GROUPS]) {
		qca_wifi_nss_plugins_warning("%px: Failed to fetch the multicast groups \n", nlh);
		return false;
	}

	/*
	 * Parse the multicast groups and get the ID of MLME/Vendor group.
	 */
	nla_for_each_nested(mcgrp, tb[CTRL_ATTR_MCAST_GROUPS], i) {
		struct nlattr *tb2[CTRL_ATTR_MCAST_GRP_MAX + 1];

		res = nla_parse(tb2, CTRL_ATTR_MCAST_GRP_MAX, (struct nlattr *)nla_data(mcgrp), nla_len(mcgrp), NULL, NULL);
		if (res < 0) {
			qca_wifi_nss_plugins_warning("%px: Error in parsing NL message multicast group %d res\n", nlh, res);
			return false;
		}

		if (!tb2[CTRL_ATTR_MCAST_GRP_NAME]) {
			qca_wifi_nss_plugins_info("%px: Multicast group name not resolved.\n", nlh);
			continue;
		}

		if (nla_strscpy(data, tb2[CTRL_ATTR_MCAST_GRP_NAME], sizeof(data)) < 0 ||
		    (strcmp(data, "vendor") && strcmp(data, "mlme"))) {
			continue;
		}

		/*
		 * Set the membership to socket.
		 */
		if (!qca_wifi_nss_plugins_nl_attr_valid(tb2[CTRL_ATTR_MCAST_GRP_ID], sizeof(u32))) {
			qca_wifi_nss_plugins_warning("%px: Parsed mcast id is invalid.\n", sock);
			return false;
		}

		mcast_id = nla_get_u32(tb2[CTRL_ATTR_MCAST_GRP_ID]);
		/*
		 * Add this socket as a memeber to the MLME or Vendor multicast group of the
		 * nl80211 family.
		 */
		res = sock->ops->setsockopt(sock, SOL_NETLINK, NETLINK_ADD_MEMBERSHIP, KERNEL_SOCKPTR((void *)&mcast_id), sizeof(mcast_id));
		if (res < 0) {
			qca_wifi_nss_plugins_warning("%px: Failed to set the multicast membership %s(%d) res %d\n", sock, data, mcast_id, res);
			return false;
		}

		if (!strcmp(data, "vendor"))
			joined_vendor = true;
		else
			joined_mlme = true;

		qca_wifi_nss_plugins_info("%px: Added the socket as a member to nl80211 %s(%d) multicast group \n", sock, data, mcast_id);
	}

	return joined_vendor && joined_mlme;
}

/*
 * qca_wifi_nss_plugins_nl_construct_message()
 *	Construct a message to generic control family to resolve the
 *	nl80211 multicast groups.
 */
static struct nlmsghdr *qca_wifi_nss_plugins_nl_construct_message(struct sk_buff *skb)
{
	struct nlmsghdr *nlh;
	struct genlmsghdr *ghdr;
	int res = 0;

	/*
	 * Construct the nl header with command addressing to control
	 * family.
	 */
	nlh = nlmsg_put(skb, 0, 0, GENL_ID_CTRL, GENL_HDRLEN, 0);
	if (!nlh) {
		qca_wifi_nss_plugins_warning("%px: Error in constructing nl header !\n", skb);
		return NULL;
	}

	/*
	 * Construct the genl header.
	 */
	nlh->nlmsg_flags |= NLM_F_REQUEST;

	ghdr = nlmsg_data(nlh);
	ghdr->cmd = CTRL_CMD_GETFAMILY;
	ghdr->version = 1;
	ghdr->reserved = 0;

	/*
	 * Add the family name attribute that ECM wants to resolve.
	 */
	res = nla_put_string(skb, CTRL_ATTR_FAMILY_NAME, "nl80211");
	if (res) {
		qca_wifi_nss_plugins_warning("%px: Failed to put family name attribute \n", skb);
		return NULL;
	}

	nlh->nlmsg_len = skb->len;

	return nlh;
}

/*
 * qca_wifi_nss_plugins_nl_resolve_nl80211_family()
 *	Resolve the nl80211 family multicast groups to
 *	receive Wi-Fi specific events.
 */
static int qca_wifi_nss_plugins_nl_resolve_nl80211_family(struct socket *sock, struct sockaddr_nl *addr)
{
	struct nlmsghdr *nlh;
	struct kvec iov;
	struct msghdr mhdr = {};
	struct sk_buff *skb;
	int ret = -EMSGSIZE;
	int size;

	skb = genlmsg_new(NLMSG_DEFAULT_SIZE, GFP_KERNEL);
	if (!skb)
		return -ENOBUFS;

	/* The constructor borrows skb; kernel_sendmsg copies its contents. */
	nlh = qca_wifi_nss_plugins_nl_construct_message(skb);
	if (nlh) {
		iov.iov_base = nlh;
		iov.iov_len = nlh->nlmsg_len;
		ret = kernel_sendmsg(sock, &mhdr, &iov, 1, iov.iov_len);
	}
	nlmsg_free(skb);
	if (ret < 0)
		return ret;

	size = qca_wifi_nss_plugins_nl_event_rx(sock, addr, __ewn.buf,
			QCA_WIFI_NSS_PLUGINS_NL_GENEL_MESSAGE_SIZE);
	if (size < 0)
		return size;

	nlh = (struct nlmsghdr *)__ewn.buf;
	if (!NLMSG_OK(nlh, size) || nlh->nlmsg_type != GENL_ID_CTRL ||
	    !qca_wifi_nss_plugins_nl_genl_ctrl_response(nlh, sock))
		return -EINVAL;

	return 0;
}

static int qca_wifi_nss_plugins_nl_event_thread(void *arg)
{
	struct sockaddr_nl saddr;
	int size;

	while (!kthread_should_stop()) {
		size = qca_wifi_nss_plugins_nl_event_rx(__ewn.sock, &saddr, __ewn.buf,
				QCA_WIFI_NSS_PLUGINS_NL_GENEL_MESSAGE_SIZE);
		if (size > 0)
			qca_wifi_nss_plugins_nl_event_handler(__ewn.buf, size);
	}

	return 0;
}

int qca_wifi_nss_plugins_nl_event_start(void)
{
	struct sockaddr_nl saddr = { .nl_family = AF_NETLINK };
	int err;

	if (__ewn.thread)
		return 0;

	/* Resolve synchronously so init can unwind all callbacks on failure. */
	err = sock_create(AF_NETLINK, SOCK_RAW, NETLINK_GENERIC, &__ewn.sock);
	if (err)
		return err;

	/* Bound both the control reply wait and kthread_stop() latency. */
	__ewn.sock->sk->sk_rcvtimeo = HZ;
	err = __ewn.sock->ops->bind(__ewn.sock, (struct sockaddr *)&saddr, sizeof(saddr));
	if (err)
		goto release;

	__ewn.buf = kmalloc(QCA_WIFI_NSS_PLUGINS_NL_GENEL_MESSAGE_SIZE, GFP_KERNEL);
	if (!__ewn.buf) {
		err = -ENOMEM;
		goto release;
	}

	err = qca_wifi_nss_plugins_nl_resolve_nl80211_family(__ewn.sock, &saddr);
	if (err)
		goto free_buf;

	__ewn.thread = kthread_run(qca_wifi_nss_plugins_nl_event_thread, NULL, "ECM_wifi_event");
	if (!IS_ERR(__ewn.thread))
		return 0;

	err = PTR_ERR(__ewn.thread);
	__ewn.thread = NULL;
free_buf:
	kfree(__ewn.buf);
	__ewn.buf = NULL;
release:
	sock_release(__ewn.sock);
	__ewn.sock = NULL;
	return err;
}

int qca_wifi_nss_plugins_nl_event_stop(void)
{
	if (!__ewn.thread)
		return 0;

	kthread_stop(__ewn.thread);
	__ewn.thread = NULL;
	sock_release(__ewn.sock);
	__ewn.sock = NULL;
	kfree(__ewn.buf);
	__ewn.buf = NULL;
	return 0;
}
