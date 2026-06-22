
ifeq ($(shell docker compose version >/dev/null 2>&1 && echo yes),yes)
    DOCKER_COMPOSE := docker compose
else
    DOCKER_COMPOSE := docker-compose
endif

install:
	$(DOCKER_COMPOSE) up -d

remove:
	@chmod +x confirm_remove.sh
	@./confirm_remove.sh

start:
	$(DOCKER_COMPOSE) start
startAndBuild: 
	$(DOCKER_COMPOSE) up -d --build

stop:
	$(DOCKER_COMPOSE) stop

update:
	# Calls the LLM update script
	chmod +x update_ollama_models.sh
	@./update_ollama_models.sh
	@git pull
	$(DOCKER_COMPOSE) down
	# Make sure the ollama-webui container is stopped before rebuilding
	@docker stop open-webui || true
	$(DOCKER_COMPOSE) up --build -d
	$(DOCKER_COMPOSE) start

dev:
	@printf "==========================================================\n"
	@printf "🚀 Starting Open WebUI Backend via Docker...\n"
	@$(DOCKER_COMPOSE) up -d
	@printf "\n"
	@printf "🔍 Verifying Ollama GPU status...\n"
	@pid=$$(systemctl show --property MainPID --value ollama 2>/dev/null || echo 0); \
	if [ "$$pid" -eq 0 ] || [ -z "$$pid" ]; then \
		printf "   ❌ \033[1;31mError: Ollama service is not running!\033[0m\n"; \
	else \
		gpu_info=$$(journalctl -u ollama --no-pager | grep "ollama\[$$pid\]" | grep -i "inference compute" | grep -v "library=cpu" | tail -n 1 || true); \
		if [ -n "$$gpu_info" ]; then \
			gpu_name=$$(echo "$$gpu_info" | grep -oP 'description="[^"]+"' | cut -d'"' -f2); \
			lib_name=$$(echo "$$gpu_info" | grep -oP 'library=\w+' | cut -d'=' -f2); \
			printf "   ✅ GPU Acceleration Active: \033[1;32m%s\033[0m (%s backend)\n" "$$gpu_name" "$$lib_name"; \
		else \
			printf "   ⚠️  \033[1;31mWarning: Ollama is running on CPU! GPU not detected or driver error.\033[0m\n"; \
		fi; \
	fi
	@printf "\n"
	@printf "🔗 \033[1mCLICKABLE LINKS:\033[0m\n"
	@printf "   Frontend:      \033[1;36mhttp://localhost:5173\033[0m\n"
	@printf "   Backend:       \033[1;32mhttp://localhost:3000/\033[0m\n"
	@printf "   Admin Backend: \033[1;35mhttp://localhost:3001/\033[0m\n"
	@printf "   Coqui XTTS:    \033[1;33mhttp://localhost:8020/health\033[0m\n"
	@printf "==========================================================\n\n"
	@printf "⚡ Starting Admin Backend...\n"
	@cd admin-backend && (node --experimental-sqlite server.js > backend.log 2>&1 &)
	@if [ -d "coqui-xtts-main" ] && [ -f "coqui-xtts-main/app.py" ]; then \
		printf "⚡ Starting Coqui XTTS API Server...\n"; \
		cd coqui-xtts-main && ( .venv/bin/python app.py > coqui.log 2>&1 & ); \
	fi
	@printf "⚡ Starting React Frontend dev server...\n"
	@cd new-frontend && npm run dev


