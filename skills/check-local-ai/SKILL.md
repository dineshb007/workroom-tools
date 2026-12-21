---
name: check-local-ai
description: Check whether Ollama or LM Studio answers locally. Compare planned tokens with a running Ollama model’s context, or test answer order on invented requests.
---

# Check local AI

For a request such as “Is Ollama running here without downloading anything?”, start with the connection check only. Run the matching command from this skill folder using Python 3. Use the machine running the server. If the assistant runs elsewhere, explain that its loopback address belongs to that other environment.

## Check the server

For Ollama on port 11434, run

```sh
python3 scripts/check.py
```

For LM Studio on port 1234, run

```sh
python3 scripts/check.py --lm-studio
```

Add `--port` with a different port number only when the user has identified it. Leave services, network settings and downloads unchanged.

- If Ollama answers but the requested model is missing, report both facts. Exit code 2 can mean the default tag was absent even when other models are available. For a known local text model, repeat with `--model` and its exact tag.
- If LM Studio answers, give the model count. This check stops at the model list.
- If there is no reply, report the port and the observed failure. Check the selected server and port before drawing conclusions about installation.

## Check how much fits in a running Ollama model

For “Will this fit in my current chat?”, use the exact tag from `ollama ps`. Get the planned token total from the user or their tokenizer. Include chat history, instructions, tools, attachments and the reply. Never estimate the total from a private document without permission. With 3,072 planned tokens, for example, run

```sh
python3 scripts/check.py --model smollm2:135m-instruct-q4_K_M --context 3072
```

This reads only the local running model list. No prompt, download or model load. Code 0 means the count fits the current estimate. Code 3 means the exact local model is not running. Code 4 gives the shortfall. If there is no usable context length, report that it is unknown. Do not substitute the advertised maximum, change settings or claim that a previous chat was truncated.

## Test replies only when requested

Confirm that the selected Ollama model runs locally. The trial makes 24 generation requests using 12 invented hotel messages, each with the choices in both orders. Tell the user the workload before running it. Use the following example only if this exact model is already present.

```sh
python3 scripts/check.py --model smollm2:135m-instruct-q4_K_M --test
```

For a requested saved report, add `--save` with a new JSON path. Keep real customer messages out of the trial.

Report valid replies out of 24 and the first-order, reversed-order and both-correct counts out of 12. Report changed answers separately. Check the affected pairs for missing replies before attributing changes to order. Treat any failures as examples for review. This small exercise cannot establish reliability on other tasks.

## Compare the prompt and allowed answer order

For a deeper study requested by the user, tell them it will send **256 invented requests per local model**. Check that the model is local and supports structured outputs. Run `python3 scripts/study.py --run --model MODEL_TAG --save my-study.json` with their installed tag and a new output path. The short test and this study use different formats.

Open the [order study](https://dineshb007.github.io/workroom-tools/team-order/) and choose the study file. Report disagreements, invalid replies and mistaken handoffs separately. A low error count can simply mean the model handed off very little. Never forward a real guest request using these example rules.
