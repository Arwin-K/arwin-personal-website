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
      subtitle="How often can a local router choose a 1.5B model and preserve the answer quality of a 7B model? A comparison of seven policies on Apple Silicon."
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
          I built Open Model Gateway to make a decision before generation begins. Given a prompt, the gateway can run Qwen 2.5 locally at either 1.5 billion or 7 billion parameters. I wanted to know how much work the smaller model could take on while keeping the fraction of correct answers within three percentage points of always using the 7B model.
        </p>
        <p>
          I compared seven policies on the same 500 validation prompts. NVIDIA Nemotron 3.5 Decision returned a valid choice every time and sent 497 prompts to the 1.5B model. Those choices yielded 326 correct completions, or 65.2%. Always using the 7B model yielded 402, or 80.4%. A trained DistilBERT classifier reached the same 80.4% by selecting the 7B model for every prompt. The saved answers show where a better router could have made a difference.
        </p>
      </section>

      <section className="research-summary" aria-labelledby="gateway-summary">
        <h2 id="gateway-summary">In brief</h2>
        <ul>
          <li><strong>Both models succeeded on 306 prompts.</strong> A router could have used the smaller model on any of those requests without losing a correct answer.</li>
          <li><strong>Only the 7B model succeeded on 96 prompts.</strong> Recognizing those requests was the hardest part of the routing problem.</li>
          <li><strong>Neither candidate met both release criteria.</strong> Nemotron missed the quality target. DistilBERT missed the minimum 10% share of small-model requests.</li>
          <li><strong>Decisions took time.</strong> Median routing latency was 10.8 ms for DistilBERT and 1,059.8 ms for Nemotron in their respective runs.</li>
        </ul>
      </section>

      <section id="problem">
        <p className="research-section-label">01</p>
        <h2>What can a router know before generation?</h2>
        <p>
          A question like “What is 7 times 8?” seems like an easy choice for the smaller model. A short programming prompt can be harder to judge. A single condition about duplicate values can determine whether a plausible implementation passes its tests. The router has to make its choice from the request alone, before either answer exists.
        </p>
        <p>
          Running both generators would give me two answers to inspect, but it would also spend the very computation I wanted to avoid. I used that expensive procedure during evaluation. It gave me a pair of outcomes for each prompt and let me ask what would have happened if a policy had chosen the other model.
        </p>
        <Figure number={1} src={`${FIGURES}/local-routing.png`} alt="The CLI passes a prompt to a routing policy that selects either Qwen 2.5 1.5B or Qwen 2.5 7B.">
          The local request path. The policy chooses a generator, and Ollama runs the selected model. The comparison uses these two local tiers with paid generation disabled.
        </Figure>
        <p>
          I set the release criteria before joining the decisions to the answers. A candidate had to send at least 50 of the 500 requests to the smaller model. The 7B reference got 402 right, so a three-point margin allowed a loss of at most 15 correct completions. That put the cutoff at 387. The two requirements rule out a policy that simply chooses the same model every time.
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
          In a live Mac run, Nemotron chose the small tier with probability 0.9987. The chat command then produced the right answer. I repeated the routing step with the minimum choice probability set to 1.0, which forced the fallback on this request.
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
          The two models answer different questions. Nemotron distributes probability across the available choices. DistilBERT estimates the chance that each generator will answer correctly. Both generators can succeed on the same prompt, so those probabilities can add up to more than one. The classifier checks the cheaper tier first and stops at the first threshold it clears.
        </p>
        <p>
          The 0.90 setting describes the target accuracy among answers kept at a tier. I chose the thresholds from training predictions to reach that target. At the 0.822 cutoff, only 0.9% of training prompts qualified for the smaller model. That gave me an early indication of how few requests the classifier would send there. When neither local score clears its threshold and the frontier is disabled, the CLI records that it would have escalated and uses the strongest available local tier.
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
          That last distinction matters. The 1.5B model produced 324 correct answers and 19 parse errors. Dividing by the 481 binary-scored answers gives 67.4%. Dividing by all 500 requests gives 64.8%. I used the second measure because a request that produces an unusable answer still costs a turn.
        </p>
        <h3 className="research-subheading">Replaying a choice against a saved answer</h3>
        <p>
          I collected both local outputs with matched task templates and a 512-token cap. The December 22 run measured 500 live choices each for Nemotron and DistilBERT. I joined those decisions, earlier Laya and prompted-model decisions, and fixed or random choices to the saved outputs by prompt ID and tier.
        </p>
        <p>
          This gives every policy the same answer when it selects the same tier on the same prompt. It also fixes the generation sample. The comparison estimates the effect of changing the choice given those particular answers. Measuring how long a user waits for a complete reply would require a separate live run.
        </p>
      </section>

      <section id="results">
        <p className="research-section-label">04</p>
        <h2>Where the smaller model was enough</h2>
        <p>
          The difference between the two fixed baselines was 78 correct answers. That number hides a useful asymmetry. At least one model answered correctly on 420 prompts. Since the smaller model got 324 right and the larger model got 402 right, the overlap was 324 + 402 − 420 = 306.
        </p>
        <Figure number={2} src={`${FIGURES}/paired-outcomes.png`} alt="Both models answered 306 prompts correctly, only 1.5B answered 18 correctly, only 7B answered 96 correctly, and neither answered 80 correctly.">
          Paired outcomes derived from the two fixed baselines and the 420 prompts with a successful local answer in the validation report. Parse errors count as unsuccessful completions.
        </Figure>
        <p>
          A router with perfect hindsight could have sent the 324 prompts that the small model solved to that model and the rest to the 7B model. It would have achieved 420 correct completions, or 84.0%, while using the small tier 64.8% of the time. That is a ceiling for choosing between these saved answers. A live router has to infer those outcomes from the prompt.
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
          Multiple choice contributed the largest net gain, with 34 additional correct answers in 200 requests. Even within one task, the larger model sometimes lost an answer the smaller one got right. Among the multiple-choice pairs with binary scores for both models, moving to 7B corrected 44 errors and introduced nine. A single rule based on task type would miss those reversals.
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
          Nemotron chose the larger model just three times. Those substitutions added two correct answers over always using 1.5B. The gap to always using 7B was 15.2 percentage points. I resampled matched prompt groups 2,000 times, keeping each policy’s results paired with the baseline. The 95% interval for the difference ran from −19.2 to −11.4 points. Even the upper end fell well below the allowed loss of three points.
        </p>
        <p>
          DistilBERT and Laya preserved the baseline score, but neither reached 50 small selections. I kept DistilBERT as the default. Its decision record still tells the user when a request would have escalated, and its latency was the lowest among the measured routers.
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
          The Brier score averages the squared difference between each forecast and its outcome. The three rows describe different events, so I read each against its own task. In particular, the small model’s low calibration error tells us little about how many prompts clear its 0.822 threshold.
        </p>
        <h3 className="research-subheading">Why the training mix changed</h3>
        <p>
          The first classifier had only seen benchmark questions. In the terminal, it gave “hello” and “prove the twin prime conjecture” similar scores. I added 849 everyday training prompts to 1,498 benchmark examples. For the everyday set, a separate Phi-4 model graded the two answers without seeing which generator wrote them. A score of four or five on a five-point rubric counted as a pass.
        </p>
        <p>
          I tested the two classifiers on 177 everyday validation prompts with frontier escalation available in the evaluation. At the 0.90 target, the first classifier kept 80% on 7B with 71.1% accuracy among those retained. The retrained classifier kept 38% with 88.2% accuracy. The remaining requests would have escalated. That gain in accuracy came with a substantial drop in coverage.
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
          One paraphrase had a cosine score of 0.869. A near miss reached 0.887. Raising the retrieval cutoff enough to reject that near miss would also have discarded the useful paraphrase. The verifier accepted both paraphrases and rejected both near misses. Across all 12 queries, median latency rose by 15 ms relative to the disabled cache.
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
          At concurrency 16, the 1.5B server produced 25,600 output tokens in 42.3 seconds. That works out to roughly 9.5 times its serial throughput. A user in that batch still waited a median of 444 ms for the first token, up from 31 ms in the serial run. The server completed more work per second while each request took longer.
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
          The 306 prompts that both generators answered correctly give the router room to save work. The 96 that only the 7B model answered correctly explain why choosing the smaller model almost every time was costly. In a future experiment, I would vary the threshold on training data and count how often the router sends a prompt to 1.5B when only 7B can solve it. I would choose a policy that minimizes those errors while sending at least 10% of requests to the smaller model. A fresh evaluation could then measure the full cost of each request, including the time spent making the decision.
        </p>
      </section>
    </ResearchPage>
  );
}
