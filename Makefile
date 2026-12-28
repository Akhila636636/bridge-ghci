.PHONY: run test e2e eval lint chapter

run:            ## Start Bridge
	python3 start.py

test:           ## Server and app tests
	cd server && ../.venv/bin/pytest
	cd web && npx vitest run

e2e:            ## The whole app in a real browser, phone and computer size
	cd web && npm run build && npx playwright test

eval:           ## How well doubts find their answers
	cd web && npm run eval

lint:
	cd server && ../.venv/bin/ruff check . && ../.venv/bin/ruff format --check . && ../.venv/bin/mypy
	cd web && npx tsc --noEmit && npx eslint .

chapter:        ## Rebuild the sample chapter, its PDF and its voice clips
	.venv/bin/python content/tools/build_pack.py --audio
	.venv/bin/python content/tools/build_study.py
