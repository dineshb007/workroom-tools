# Try a local model on a small job

Use Python 3.10 or later on the same computer as Ollama. Start Ollama. From this folder, run `ollama list`, then `python3 check.py`. On Windows you can use `py` in place of `python3`. The checker never installs a model.

## Does the current chat have enough room?

Read the CONTEXT column in `ollama ps` while the model is running. Use the exact tag from that row. Add your prompt, history, files, instructions and reply allowance in the [token planner](https://dineshb007.github.io/workroom-tools/library/context-budget/). With a planned total of 3,072 tokens, for example, run

```sh
python3 check.py --model smollm2:135m-instruct-q4_K_M --context 3072
```

This only reads the [list of running models](https://docs.ollama.com/api/ps) on this computer. With 2,048 loaded you are short by 1,024. With 4,096 loaded you have 1,024 spare. An exact fit leaves no margin for missing instructions. An estimate cannot show what happened to earlier messages. [Try it in the browser](https://dineshb007.github.io/workroom-tools/first-chat/#context).

## Try an answer-order test

To use the optional starter model, first review [the model card](https://ollama.com/library/smollm2:135m-instruct-q4_K_M). Download it with `ollama pull smollm2:135m-instruct-q4_K_M` if you choose. This needs internet access once.

Run `python3 check.py --test --save report.json`. To use another installed local text model that supports a JSON schema, add `--model` followed by the exact local tag. Use a new file name for each run. Each test sends 12 fictional hotel messages to your local runtime twice, reversing the list of teams.

Compare the two sets of answers with the expected teams. A valid label can still send a request to the wrong team. A changed label shows sensitivity to order. These examples cannot measure real hotel performance.

Open the [interactive report reader](https://dineshb007.github.io/workroom-tools/local-lab/) or use local-lab/index.html in the offline Workroom. Select your file to compare. The file stays in your browser. The included hotel-test.json is a recorded example.

## A closer look at order

[Two votes for the wrong team](https://dineshb007.github.io/workroom-tools/team-order/) shows the recorded replies from SmolLM2 135M and Qwen2.5 0.5B. You can open team-smollm2.json and team-qwen.json there, even in the offline edition. The site calculates the counts in your browser.

For a new study, use Python 3.10 or newer, start Ollama and run `ollama list`. Pick a local text model with structured output support. Run `python3 study.py --run --model MODEL_TAG --save my-study.json`. Replace MODEL_TAG with the exact tag. On Windows use `py` instead of `python3`. Use a new filename. Each model gets **256 requests**. Allow time for them to finish. No downloads or real guest data are needed. For a short check, use the 24-request test above.

The first 12 cases use four combinations. In `first`, both lists start with Bookings. In `prompt`, only the names in the question change order. In `schema`, only the allowed JSON values change order. In `reverse`, both lists change order.

The second set has 20 new requests. The allowed JSON values stay fixed. The list of team names runs forwards and backwards, first with the short prompt and then with descriptions in `explained` and `explainedReverse`. The longer prompt also tells the model what to do about mixed requests. We rotate the four conditions from one message to the next and reverse the entire sequence in the repeat. Use the first pass for the tables and compare the repeat separately.

A request passes the two-vote rule only when both replies name the same operational team. Everything else goes to a person. The label Review is a separate expected choice. An invalid reply is null. Avoid publishing reports that include private data or internal model names.
