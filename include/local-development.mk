# allow for local directory containing source to be used

LOCAL_SRC ?= $(TOPDIR)/qca/src/$(PKG_NAME)

ifeq (exists, $(shell [ -d $(LOCAL_SRC) ] && echo exists))
PKG_REV:=$(shell cd $(LOCAL_SRC)/ && git log -1 --format=%h --abbrev=7 -- . 2>/dev/null)
ifeq ($(PKG_REV),)
PKG_REV:=$(shell cd $(LOCAL_SRC)/ && git rev-parse --short=7 HEAD 2>/dev/null || echo local)
endif
PKG_VERSION ?= g$(PKG_REV)
PKG_SOURCE_URL:=
PKG_UNPACK=mkdir -p $(PKG_BUILD_DIR); $(CP) $(LOCAL_SRC)/* $(PKG_BUILD_DIR)/
endif
