import { CodeBlock, Figure, ResearchPage, ResultsTable } from "./ResearchPage";

const REPO = "https://github.com/Arwin-K/open-model-gateway";
const SOURCE = `${REPO}/blob/main`;
const FIGURES = "/projects/open-model-gateway";

const sources = [
  ["Technical report", "docs/TECHNICAL_REPORT.md", "The December 22 comparison, calibration results, and runtime measurements"],
  ["Architecture", "docs/ARCHITECTURE.md", "CLI request flow, model selection, and evaluation boundaries"],
  ["Router guide", "docs/ROUTER.md", "Model setup, classifier training, thresholds, and fallback behavior"],
  ["Benchmark design", "docs/DAY2_DATASETS.md", "Dataset revisions, grouping, prompt templates, and scoring"],
  ["Evaluation workflow", "docs/EVALUATION_WORKFLOW.md", "Rebuilding the manifest and running bounded evaluations"],
  ["Validation results", "evidence/release-router-validation-20261222.json", "Policy counts, timing samples, confidence intervals, and calibration bins"],
  ["Experiment log", "docs/EXPERIMENTS.md", "Per-task results, earlier classifier runs, and the code rescore"],
  ["Mac execution trace", "evidence/testing/release-20261222-nemotron-mac-smoke.txt", "The arithmetic request and forced fallback shown above"],
  ["Cache pilot", "evidence/release-execution-pilot-20261222.json", "Retrieval scores, verifier decisions, and end-to-end latency"],
  ["Tesla T4 run", "evidence/colab/vllm-t4-20261205T041550Z/summary.json", "Model revisions, server arguments, workloads, and serving metrics"],
];

export function GatewayResearchPage() {
  return (
    <ResearchPage
      title="Open Model Gateway"
      subtitle="How big a model do you need to multiply 7 by 8? One router picked 1.5 billion parameters. Another picked 7 billion. I tested seven routing policies to find out when the extra work pays off."
      category="LLM systems"
      date="December 2026"
      hardware="Apple Silicon"
      repo={REPO}
      paper={`${SOURCE}/docs/TECHNICAL_REPORT.md`}
      paperLabel="Report"
      contents={[
        ["abstract", "Abstract"],
        ["problem", "The problem"],
        ["routing", "Routing a prompt"],
        ["method", "Method"],
        ["results", "Results"],
        ["calibration", "Calibration"],
        ["verification", "Verification"],
        ["serving", "Serving on a T4"],
        ["reproduction", "Reproduction"],
      ]}
    >
      <section id="abstract" className="research-abstract">
        <h2>Abstract</h2>
        <p>
          What caught my attention was the decision that came before the answer. NVIDIA Nemotron 3.5 Decision picked the smaller model with 99.87% confidence. I forced the gateway to consult its fallback, DistilBERT, on the same question. It estimated an 80.62% chance that the smaller model would get it right. Its cutoff was 82.2%.
        </p>
        <p>
          I built Open Model Gateway to choose between two local Qwen 2.5 models before either starts generating an answer. On 500 matched validation prompts, Nemotron chose the 1.5B model 497 times and achieved 65.2% correct completions. DistilBERT chose the 7B model all 500 times and matched its 80.4% baseline. Yet both generators answered 306 of those prompts correctly. Why did the classifier send every request to 7B?
        </p>
      </section>

      <section className="research-summary" aria-labelledby="gateway-summary">
        <h2 id="gateway-summary">In brief</h2>
        <ul>
          <li><strong>114 prompts separated the models.</strong> Only 7B got 96 right. Only 1.5B got 18 right. On the other 386, the choice made no difference to the score.</li>
          <li><strong>Each router met one release target.</strong> Nemotron sent 99.4% of prompts to 1.5B. DistilBERT preserved all 402 correct answers from the 7B baseline.</li>
          <li><strong>Routing itself took time.</strong> Median decision latency was 10.8 ms for DistilBERT and 1,059.8 ms for Nemotron, a roughly 98-fold difference.</li>
        </ul>
      </section>

      <section id="problem">
        <p className="research-section-label">01</p>
        <h2>What can a router know before generation?</h2>
        <p>
          Take a simple programming task. Find the second-largest number in a list. For <code>[9, 9, 4]</code>, should the answer be 9 or 4? Add the word “distinct” and the answer is 4. One word changes which implementation passes the tests. A router has to spot that kind of difficulty from the request alone.
        </p>
        <p>
          During evaluation I could afford to ask both models. That meant collecting 1,000 answers for 500 questions. For each question I could then check whether switching models would have rescued a wrong answer, spoiled a correct one, or left the score unchanged.
        </p>
        <Figure number={1} src={`${FIGURES}/local-routing.png`} alt="The CLI passes a prompt to a routing policy that selects either Qwen 2.5 1.5B or Qwen 2.5 7B.">
          The local request path. The policy chooses a generator, and Ollama runs the selected model. The comparison uses these two local tiers with paid generation disabled.
        </Figure>
        <p>
          I set two requirements before joining the routing decisions to the answers. A candidate had to send at least 10% of requests to 1.5B and finish within three percentage points of the 7B baseline. On 500 prompts, that meant at least 50 small-model selections and at least 387 correct answers. The router could give up 15 of the 402 correct completions from always using 7B.
        </p>
      </section>

      <section id="routing">
        <p className="research-section-label">02</p>
        <h2>Following a prompt through the gateway</h2>
        <p>
          The terminal application exposes two useful commands. <code>route</code> shows the decision without generating an answer. <code>chat --model auto</code> makes the decision and sends the request to the selected backend. An explicit model choice skips the router, which is how I collected the answer pairs.
        </p>
        <ol className="research-stages">
          <li><strong>Check eligibility.</strong> The CLI validates the configured models and builds the set of choices. A single eligible tier can be selected directly.</li>
          <li><strong>Score the prompt.</strong> The default policy runs DistilBERT in the same process. The optional Nemotron policy sends a typed choice to Ollama over loopback. Laya provides a separate in-process comparison.</li>
          <li><strong>Handle failure.</strong> A timeout, invalid reply, or choice below the configured confidence cutoff can send a Nemotron request to DistilBERT. The decision record identifies the policy that actually selected the tier.</li>
          <li><strong>Generate the answer.</strong> The local backend streams the reply. A configured frontier provider has its own admission checks for requests, tokens, and spending.</li>
        </ol>

        <h3 className="research-subheading">One question, two decisions</h3>
        <p>
          Back to 7 × 8. With the default Nemotron cutoff of zero, the gateway accepted its choice and Qwen 1.5B returned 56. I then raised the cutoff to 1.0. Even a 99.87% preference fell short of that deliberate test setting, so the gateway handed the same prompt to DistilBERT.
        </p>
        <CodeBlock label="Mac execution trace · Selected fields">{`
Prompt: What is 7 times 8?

Nemotron 3.5 Decision
  P(choose small)   = 0.9987
  P(choose medium)  = 0.0013
  Selected          = qwen2.5:1.5b
  Answer            = 56

DistilBERT fallback
  P(small correct)  = 0.8062  < 0.822
  P(medium correct) = 0.9056 >= 0.773
  Selected          = qwen2.5:7b
        `}</CodeBlock>
        <p>
          Read the first pair of numbers as a vote. Nemotron splits 100% between the two choices. DistilBERT makes two separate forecasts, and both models can get the same question right. Its estimates add up to 171.18%. The classifier checks the cheaper model first. Here it missed the small cutoff by 1.58 percentage points, then cleared the medium cutoff by 13.26 points.
        </p>
        <p>
          Why does a 90% accuracy target produce an 82.2% cutoff? The target applies to the whole group of requests a model keeps. I used predictions on training examples that each classifier fold had held back, then chose thresholds based on how often the retained answers were correct. Only 0.9% of training prompts cleared the small cutoff. When neither local score qualifies and the frontier is disabled, the CLI records that it would have escalated and uses the strongest available local model.
        </p>
      </section>

      <section id="method">
        <p className="research-section-label">03</p>
        <h2>Building a matched comparison</h2>
        <p>
          The benchmark contains 2,500 prompts from three pinned datasets. I grouped exact duplicates after normalizing case and whitespace, retained one representative per group, and assigned the groups to project splits with a fixed seed. The repository stores the IDs and hashes needed to check a rebuild. The original questions, reference answers, and hidden tests stay in the local evaluation directory.
        </p>
        <ResultsTable
          caption="Table 1. Project splits by task. The December routing comparison uses the validation column."
          headers={["Dataset", "Training", "Validation", "Held out", "Total"]}
          rows={[
            ["GSM8K math", "660", "220", "220", "1,100"],
            ["MMLU choice", "600", "200", "200", "1,000"],
            ["MBPP code", "240", "80", "80", "400"],
            ["Total", "1,500", "500", "500", "2,500"],
          ]}
        />
        <p>
          Each task has its own scoring rule. For math, the scorer extracts the final numerical answer. For multiple choice, it looks for an explicit A–D selection. For Python, the generator sees the task description and the evaluator runs hidden tests in a bounded Docker container. A response that the scorer cannot parse remains in the denominator for correct completions.
        </p>
        <p>
          Here’s how much the denominator matters. The 1.5B model returned 324 correct answers, 157 incorrect answers, and 19 responses the scorer could not parse. Among the 481 answers with a pass or fail score, accuracy was 67.4%. Across all 500 requests, the correct completion rate was 64.8%. I used the second measure because a user who gets an unusable answer still spent a turn.
        </p>
        <h3 className="research-subheading">Replaying a choice against a saved answer</h3>
        <p>
          I collected both local outputs with matched task templates and a 512-token cap. The December 22 run measured 500 live choices each for Nemotron and DistilBERT. I joined those decisions, earlier Laya and prompted-model decisions, and fixed or random choices to the saved outputs by prompt ID and tier.
        </p>
        <p>
          Imagine two routers both choose 7B for question 42. They get credit for exactly the same saved answer. If one chooses 1.5B instead, its score changes only when the two saved answers differ in correctness. This isolates the effect of the routing choice. It also means the decision timings measure only the time to choose a model. I would need a live run to measure the wait for a complete reply.
        </p>
      </section>

      <section id="results">
        <p className="research-section-label">04</p>
        <h2>Where the smaller model was enough</h2>
        <p>
          At first glance, the 7B model won by 78 correct answers. I wanted to know where those 78 came from. At least one model succeeded on 420 prompts. Adding the two totals counts every shared success twice, so the overlap was 324 + 402 − 420 = 306. That leaves 96 successes unique to 7B and 18 unique to 1.5B. Subtracting 18 from 96 gives the original gap of 78.
        </p>
        <Figure number={2} src={`${FIGURES}/paired-outcomes.png`} alt="Both models answered 306 prompts correctly, only 1.5B answered 18 correctly, only 7B answered 96 correctly, and neither answered 80 correctly.">
          Paired outcomes derived from the two fixed baselines and the 420 prompts with a successful local answer in the validation report. Parse errors count as unsuccessful completions.
        </Figure>
        <p>
          Suppose I could peek at the answers first. I’d send the 324 prompts that 1.5B solved to that model and give the remaining 176 to 7B. That would recover another 96 correct answers, for a total of 420 out of 500, or 84.0%. It’s the best possible score with these saved answers. The router would use 1.5B for 64.8% of requests, but it would need to know the outcomes in advance.
        </p>
        <ResultsTable
          caption="Table 2. Correct completions by task for the two fixed policies."
          headers={["Task", "Prompts", "1.5B correct", "7B correct", "Net gain"]}
          rows={[
            ["Math", "220", "175", "207", "+32"],
            ["Multiple choice", "200", "116", "150", "+34"],
            ["Python code", "80", "33", "45", "+12"],
            ["Total", "500", "324", "402", "+78"],
          ]}
        />
        <p>
          The largest gain came from multiple choice, where accuracy rose from 58% to 75%. Math went from 79.5% to 94.1%, and code went from 41.3% to 56.3%. Even in multiple choice, the larger model sometimes lost an answer the smaller model got right. Among pairs with a binary score for both models, switching to 7B corrected 44 errors and introduced nine. One additional response failed to parse on 7B, bringing the net gain to 34.
        </p>
        <Figure number={3} src={`${FIGURES}/routing-validation.png`} alt="DistilBERT, Laya, and always 7B achieved 80.4%. Random reached 72%, Nemotron 65.2%, and prompted and always 1.5B reached 64.8%.">
          The repository’s validation chart. The three policies at 80.4% made almost identical choices. The small-model counts below show how much work each policy actually moved.
        </Figure>
        <ResultsTable
          caption="Table 3. Policy outcomes and decision latency. Dashes indicate fixed or simulated choices without a measured inference call."
          headers={["Policy", "Small / 500", "Correct / 500", "Rate", "p50 (ms)", "p95 (ms)"]}
          rows={[
            ["Always 7B", "0", "402", "80.4%", "—", "—"],
            ["DistilBERT", "0", "402", "80.4%", "10.8", "11.5"],
            ["Laya choice", "1", "402", "80.4%", "85.1", "137.1"],
            ["Seeded random", "240", "360", "72.0%", "—", "—"],
            ["Nemotron 3.5 Decision", "497", "326", "65.2%", "1,059.8", "1,593.5"],
            ["Prompted 1.5B", "500", "324", "64.8%", "128.4", "182.5"],
            ["Always 1.5B", "500", "324", "64.8%", "—", "—"],
          ]}
        />
        <p>
          Look at the random policy for a moment. A seeded draw sent 240 requests to 1.5B and got 360 answers right. That was 34 more than Nemotron, although it also used 7B on 257 more requests. Nemotron switched to 7B just three times and picked up two correct answers over always using 1.5B. It finished 76 answers short of the 7B baseline.
        </p>
        <p>
          How sensitive was that 15.2-point gap to the particular prompts I sampled? I drew 500 prompt groups with replacement 2,000 times, keeping each policy’s results paired with the baseline. The 95% bootstrap interval for Nemotron’s score minus the 7B score ran from −19.2 to −11.4 percentage points. Even the most favorable end of that interval missed the three-point margin.
        </p>
        <p>
          DistilBERT and Laya preserved the baseline score, but neither reached 50 small selections. I kept DistilBERT as the default. It had the lowest measured decision latency and could still flag requests for escalation. The p50 column shows the median decision time. The p95 column shows the time within which 95% of decisions finished. For Nemotron, that was about 1.59 seconds before the selected model began answering.
        </p>
      </section>

      <section id="calibration">
        <p className="research-section-label">05</p>
        <h2>What the probabilities mean</h2>
        <p>
          A router can be well calibrated and still make very few useful substitutions. Calibration asks whether a set of predictions near 80% succeeds about 80% of the time. Routing also requires the model to distinguish between requests that need the larger generator and requests that either generator can handle.
        </p>
        <p>
          I grouped predictions into ten equal-width bins and measured the average absolute gap between predicted probability and observed frequency, weighting each bin by its size. For Nemotron, the event was agreement with the cheapest successful tier. That event exists on 420 prompts. For DistilBERT, I evaluated each generator’s probability against its own binary scores.
        </p>
        <ResultsTable
          caption="Table 4. Expected calibration error (ECE) and Brier score. Each row uses its own event and eligible prompts."
          headers={["Prediction", "Prompts", "ECE", "Brier score"]}
          rows={[
            ["Nemotron choice", "420", "0.172", "0.199"],
            ["DistilBERT, 1.5B correct", "481", "0.052", "0.190"],
            ["DistilBERT, 7B correct", "494", "0.035", "0.121"],
          ]}
        />
        <p>
          One bin makes the gap concrete. On 346 prompts, Nemotron assigned its top choice at least 90% probability. Its average confidence on those prompts was 97.1%. It picked the cheapest successful model 278 times, or 80.3%. That leaves 68 misses in its most confident group.
        </p>
        <p>
          DistilBERT had a different problem. On 42 prompts it estimated an 80–90% chance that 1.5B would succeed. The smaller model actually got 38 of those 42 right, or 90.5%. Every one of those scores still fell below the 82.2% routing cutoff. The classifier had found a promising group, but the threshold kept it on 7B.
        </p>
        <p>
          The Brier score averages the squared difference between each forecast and its outcome. For a prediction of 0.80, a correct answer contributes (0.80 − 1)² = 0.04. An incorrect answer contributes (0.80 − 0)² = 0.64. Each row in the table measures a different event, so the scores need to be read in that context.
        </p>
        <h3 className="research-subheading">Why the training mix changed</h3>
        <p>
          The first classifier had only seen benchmark questions. In the terminal, it gave “hello” and “prove the twin prime conjecture” similar scores. I added 849 everyday training prompts to 1,498 benchmark examples. For the everyday set, a separate Phi-4 model graded the two answers without seeing which generator wrote them. A score of four or five on a five-point rubric counted as a pass.
        </p>
        <p>
          I tested the two classifiers on 177 everyday validation prompts with frontier escalation available in the evaluation. At the 0.90 target, the first classifier kept 80% on 7B with 71.1% accuracy among those retained. The retrained classifier kept 38% with 88.2% accuracy. The 17.1-point gain in accuracy came at a cost. The share of requests that would have escalated rose from 20% to 62%.
        </p>
        <p>
          The earlier benchmark-only classifier also kept 72% of a 499-prompt validation set on 7B at 91.4% accuracy among those retained. This is the figure on my résumé. It describes a different experiment from the 500-prompt local comparison, where every request had to receive a local answer. The everyday grades also depend on the judge’s rubric and would benefit from a human audit.
        </p>
      </section>

      <section id="verification">
        <p className="research-section-label">06</p>
        <h2>When is a cached answer safe to reuse?</h2>
        <p>
          A second experiment looked at avoiding generation entirely. Consider a cached answer to “What is the capital of France?” A paraphrase should retrieve it. A question about a different country might also retrieve it, even though the answer has changed. I wanted to measure how often a separate verifier could distinguish these cases.
        </p>
        <p>
          I seeded the cache with hand-written question and answer pairs. MiniLM embedded the queries, and FAISS retrieved candidates by cosine similarity. The similarity-only policy reused a candidate at 0.75 or above. The verified policy then asked Laya whether the stored answer still satisfied the new request, with a cutoff of 0.50. A rejected candidate sent the request back to the generator.
        </p>
        <ResultsTable
          caption="Table 5. Cache pilot on the same 12 short questions in each mode."
          headers={["Mode", "Reused", "Wrong reuse", "Correct / 12", "Median (ms)"]}
          rows={[
            ["Disabled", "0", "0", "10", "88.1"],
            ["Similarity only", "4", "2", "9", "77.9"],
            ["Verified", "2", "0", "11", "103.1"],
          ]}
        />
        <p>
          Here’s the awkward part. The capital-city paraphrase scored 0.869, while a math question with a changed number scored 0.887 against its cached match. Any retrieval threshold that rejected that math match would also have discarded the useful paraphrase. Laya estimated a 58.1% chance that the cached answer fit the paraphrase and 44.2% for the math question. The 50% cutoff separated them. Across all 12 queries, verified reuse added 15 ms to median latency relative to the disabled cache.
        </p>
        <p>
          A separate answer-verification cascade accepted nine responses. Eight matched the reference and one was wrong. Three prompts ended without an accepted answer. These small pilots expose concrete failure cases and the cost of checking them. Estimating a production hit rate would require a workload with realistic repetition and independently chosen thresholds.
        </p>
      </section>

      <section id="serving">
        <p className="research-section-label">07</p>
        <h2>What concurrency changed on a Tesla T4</h2>
        <p>
          I also measured the generators under load on a Colab Tesla T4 with vLLM 0.33.0. This run used synthetic requests with 256 input tokens and 128 output tokens. I served the 1.5B Instruct model in half precision and the 7B Instruct model with AWQ quantization. Each configuration completed 20 serial requests and 200 requests with up to 16 in flight.
        </p>
        <ResultsTable
          caption="Table 6. Aggregate output throughput and median client latency on the T4. TTFT measures time to first token."
          headers={["Model", "Concurrency", "Output tok/s", "TTFT (ms)", "Full reply (s)"]}
          rows={[
            ["1.5B", "1", "63.7", "30.6", "2.00"],
            ["1.5B", "16", "605.4", "444.3", "3.22"],
            ["7B AWQ", "1", "37.7", "43.8", "3.34"],
            ["7B AWQ", "16", "252.2", "2,649.8", "7.98"],
          ]}
        />
        <p>
          At concurrency 16, the 1.5B server produced 25,600 output tokens in 42.3 seconds. That works out to roughly 9.5 times its serial throughput. Did each user get a reply 9.5 times faster? The median wait for the first token went from 31 ms to 444 ms, and the full reply took 3.22 seconds instead of 2.00. The server completed more work per second while each request took longer.
        </p>
        <p>
          The T4 numbers describe two specific serving configurations. The Mac routing comparison used Ollama and a different workload. Adding the two sets of timings would mix hardware, generation settings, and traffic patterns. To measure the actual benefit of routing, I would run the complete request path against a fixed arrival schedule and compare latency distributions at equal answer quality.
        </p>
      </section>

      <section id="reproduction">
        <p className="research-section-label">08</p>
        <h2>Reproduction and source material</h2>
        <p>
          From a checkout of the repository, start Ollama on Apple Silicon and install the locked dependencies with Python 3.11–3.14 and <code>uv</code>. The following commands run the arithmetic example using Nemotron. The <code>route</code> command exposes the choice before the chat command generates a response.
        </p>
        <CodeBlock label="Local routing · macOS">{`
uv sync --locked --extra ui
ollama pull qwen2.5:1.5b
ollama pull qwen2.5:7b
ollama pull nemotron-3.5-decision:8b-nvfp4

export LAYA_GATEWAY_ROUTER_POLICY=nemotron-decision
export LAYA_GATEWAY_WEB=off
uv run --locked laya-gateway route 'What is 7 times 8?'
uv run --locked laya-gateway chat --show-route 'What is 7 times 8?'
        `}</CodeBlock>
        <p>
          To inspect the benchmark, use <code>eval-prepare</code> with the evaluation dependencies. The command rebuilds the private manifest from the pinned snapshots. The router guide covers training and exporting a compatible DistilBERT artifact. The public validation report records the input hashes and aggregate outcomes. Recreating the original replay requires the private generation records.
        </p>
        <p>
          The 500 held-out prompts have a separate protocol. The runner checks the frozen configuration, source revision, model identities, and training exclusions before opening those prompts. Every routing score in this article comes from development validation. The release comparison also leaves paid-provider quality and spending open.
        </p>
        <ul className="research-links">
          {sources.map(([title, path, description]) => (
            <li key={path}>
              <a href={`${SOURCE}/${path}`} target="_blank" rel="noreferrer">{title}</a>
              <span>{description}</span>
            </li>
          ))}
          <li>
            <a href={REPO} target="_blank" rel="noreferrer">Source repository</a>
            <span>Open Model Gateway CLI, model adapters, tests, and research history</span>
          </li>
        </ul>
      </section>

      <section className="research-conclusion">
        <h2>Conclusion</h2>
        <p>
          For 7 × 8, the 1.5B model was enough. The 500-prompt comparison gave me a more precise question for the next router. On which requests would switching to 7B actually change the answer from wrong to right? That happened on 96 prompts. The reverse happened on 18.
        </p>
        <p>
          I would train a classifier on those paired outcomes and use the training data to choose a threshold for the expected gain from switching models. Then I’d freeze the policy and test it on unseen prompts. The goal is still at least 10% of requests on 1.5B with a loss of at most three percentage points. This time I’d also measure the full wait from the moment a user presses Enter to the last token of the reply.
        </p>
      </section>
    </ResearchPage>
  );
}
