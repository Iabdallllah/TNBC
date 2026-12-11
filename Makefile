PYTHON ?= python3
NPM ?= npm

.PHONY: test test-py test-ts typecheck

test: test-py test-ts

test-py:
	$(PYTHON) -m pytest

test-ts:
	$(NPM) run test:ts

typecheck:
	$(NPM) run typecheck
