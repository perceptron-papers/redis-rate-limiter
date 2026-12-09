verify:
	@PORT=3212 node server.mjs & \
	SERVER_PID=$$!; \
	sleep 1; \
	OUT=$$(for i in $$(seq 1 15); do curl -s -o /dev/null -w '%{http_code} ' localhost:3212/api/work?client=verify; done); \
	kill $$SERVER_PID; \
	echo "burst statuses: $$OUT"; \
	OK=$$(echo $$OUT | tr ' ' '\n' | grep -c '^200$$'); \
	NO=$$(echo $$OUT | tr ' ' '\n' | grep -c '^429$$'); \
	if [ "$$OK" = "10" ] && [ "$$NO" = "5" ]; then echo "verify: rate limiter allowed 10, rejected 5 of 15"; else echo "verify FAILED: allowed=$$OK rejected=$$NO"; exit 1; fi
