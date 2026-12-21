# Try a local model on a small job

Use Python 3.10 or later on the same computer as Ollama. Start Ollama. From this folder, run `ollama list`, then `python3 check.py`. On Windows you can use `py` in place of `python3`. The checker never installs a model.

To use the optional starter model, first review [the model card](https://ollama.com/library/smollm2:135m-instruct-q4_K_M). Download it with `ollama pull smollm2:135m-instruct-q4_K_M` if you choose. This needs internet access once.

Run `python3 check.py --test --save report.json`. To use another installed local text model that supports a JSON schema, add `--model` followed by the exact local tag. Use a new file name for each run. Each test sends 12 fictional hotel messages to your local runtime twice, reversing the list of teams.

Compare the two sets of answers with the expected teams. A valid label can still send a request to the wrong team. A changed label shows sensitivity to order. These examples cannot measure real hotel performance.

Open the [interactive report reader](https://dineshb007.github.io/workroom-tools/local-lab/) or use local-lab/index.html in the offline Workroom. Select your file to compare. The file stays in your browser. The included hotel-test.json is a recorded example.
