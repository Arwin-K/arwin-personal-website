import { useMemo, useState } from "react";
import { useGitHubRepos } from "../hooks/useGitHub";
import { profile } from "../data/profile";
import { Icon } from "../os/Icon";
import { RepoList } from "./RepoList";

interface FeaturedProject {
  id: string;
  /** GitHub repo name under profile.github, or null when the source is private. */
  repo: string | null;
  title: string;
  area: string;
  dates: string;
  description: string;
  result: string;
  detail: string;
  image: string;
  imageAlt: string;
  tags: string[];
  /** In-site write-up. */
  article?: string;
  /** Live product. */
  site?: string;
  /** Screen-recorded demo, played inline. */
  video?: string;
}

const featured: FeaturedProject[] = [
  {
    id: "open-model-gateway",
    repo: "open-model-gateway",
    title: "Open Model Gateway",
    area: "LLM systems",
    dates: "October 2026–present",
    description:
      "A terminal app that routes prompts between Qwen 2.5’s 1.5B and 7B models on Apple Silicon. I compared seven routing policies, including Nemotron and a DistilBERT classifier I trained.",
    result: "306 of 500 prompts",
    detail: "answered correctly by both models",
    image: "/projects/open-model-gateway/local-routing.png",
    imageAlt: "A router selects the 1.5B or 7B Qwen model for a local prompt",
    tags: ["Python", "Ollama", "DistilBERT", "Nemotron"],
    article: "/open-model-gateway",
  },
  {
    id: "cuda",
    repo: "CUDA-Attention-Softmax",
    title: "CUDA Optimization of Fused Causal Softmax",
    area: "GPU systems",
    dates: "July–August 2026",
    description:
      "A fused FP32 PyTorch extension that combines scaling, masking, reduction, and normalization in one block-parallel kernel.",
    result: "1.40–3.94× faster",
    detail: "than PyTorch eager softmax on a Tesla T4",
    image: "/visuals/cuda-softmax-thumb.svg",
    imageAlt: "Bar chart of the kernel's speedup over PyTorch eager softmax, peaking at 3.94× at sequence length 1,536",
    tags: ["CUDA", "C++", "PyTorch"],
    article: "/cuda-optimization-softmax",
  },
  {
    id: "lumisense",
    repo: "LumiSense",
    title: "LumiSense AI",
    area: "Computer vision",
    dates: "January 2026–present",
    description:
      "A Raspberry Pi camera system estimating floor-level illuminance and lighting emissions for the UofT Sustainability Office.",
    result: "3.97% average error",
    detail: "against benchmark lux readings at 13 spots",
    image: "/visuals/lumisense-thumb.svg",
    imageAlt: "Floor plan of a room shaded by estimated light level, with 13 reference measurement spots",
    tags: ["PyTorch", "ONNX", "OpenCV", "Raspberry Pi"],
  },
  {
    id: "still",
    repo: null,
    title: "Still",
    area: "Social platform",
    dates: "August 2026–present",
    description:
      "A discovery and collaboration network that keeps hackathon projects alive by matching open-source projects with people who want to contribute.",
    result: "70 test files",
    detail: "across Vitest unit and Playwright end-to-end suites",
    image: "/projects/still/thumb.jpg",
    imageAlt: "Still's home feed, with a post composer, a builder's update, and projects matched to the viewer",
    tags: ["Next.js", "TypeScript", "Supabase", "PostgreSQL"],
    site: "https://still-testing.vercel.app/",
  },
  {
    id: "dynamic-island",
    repo: "dynamic-island-mac",
    title: "DynamicIsland4Mac",
    area: "macOS app",
    dates: "November 2026",
    description:
      "An open-source Dynamic Island for the MacBook notch that tracks every Claude Code and Codex session, plus now-playing, battery, calendar, and a file shelf.",
    result: "Live agent sessions",
    detail: "with alerts when one needs you, via observe-only hooks",
    image: "/projects/dynamic-island/thumb.jpg",
    imageAlt: "The expanded island under the MacBook notch, listing two running coding-agent sessions",
    tags: ["Swift", "SwiftUI", "AppKit"],
    video: "/projects/dynamic-island/demo.mp4",
  },
  {
    id: "altman-meter",
    repo: "altman-meter",
    title: "Altman Meter",
    area: "macOS app",
    dates: "November 2026",
    description:
      "A menu bar app and desktop widget for the numbers that matter when running local AI models, with Sam Altman's mood reacting to how much RAM sits idle.",
    result: "8 live metrics",
    detail: "RAM, GPU, CPU, swap, heat, and disk, all on-device",
    image: "/projects/altman-meter/thumb.jpg",
    imageAlt: "The Altman Meter menu bar panel: a furious caricature beside RAM, free disk, and battery bars",
    tags: ["Swift", "SwiftUI", "WidgetKit"],
    video: "/projects/altman-meter/demo.mp4",
  },
];

const featuredRepos = new Set(featured.flatMap((item) => (item.repo ? [item.repo.toLowerCase()] : [])));

export function ProjectsApp() {
  const { repos, loading, error } = useGitHubRepos();
  const [openDemo, setOpenDemo] = useState<string | null>(null);
  const remaining = useMemo(
    () => repos.filter((repo) => !repo.fork && !repo.archived && !featuredRepos.has(repo.name.toLowerCase())),
    [repos],
  );

  const toggleDemo = (id: string) => setOpenDemo((current) => (current === id ? null : id));

  return (
    <div className="app app--framed projects">
      <div className="app__toolbar">
        <span className="crumb">
          <Icon name="projects" size={16} />
          ~/projects
        </span>
        <span className="app__toolbar-spacer" />
        <a className="btn" href={profile.github} target="_blank" rel="noreferrer">
          <Icon name="github" size={14} />
          GitHub ↗
        </a>
      </div>

      <div className="app__scroll">
        <h2 className="sect sect--first">
          Featured
          <small>{featured.length}</small>
        </h2>
        <div className="projlist">
          {featured.map((project) => {
            const source = project.repo ? `${profile.github}/${project.repo}` : null;
            const demoOpen = openDemo === project.id;
            const thumbImage = <img src={project.image} alt={project.imageAlt} />;
            const outbound = project.article ? undefined : (project.site ?? source ?? undefined);
            return (
              <article className="proj" key={project.id}>
                {project.video ? (
                  <button
                    type="button"
                    className="proj__thumb proj__thumb--video"
                    onClick={() => toggleDemo(project.id)}
                    aria-expanded={demoOpen}
                    aria-controls={`demo-${project.id}`}
                    aria-label={`${demoOpen ? "Hide" : "Play"} the ${project.title} demo`}
                  >
                    {thumbImage}
                    <span className="proj__play" aria-hidden="true">
                      {demoOpen ? "■" : "▶"} Demo
                    </span>
                  </button>
                ) : (
                  <a
                    className="proj__thumb"
                    href={project.article ?? outbound}
                    target={project.article ? undefined : "_blank"}
                    rel="noreferrer"
                  >
                    {thumbImage}
                  </a>
                )}
                <div className="proj__body">
                  <p className="proj__kicker">
                    {project.area} · {project.dates}
                  </p>
                  <h3 className="proj__title">{project.title}</h3>
                  <p className="proj__desc">{project.description}</p>
                  <p className="proj__result">
                    <span className="mark">{project.result}</span> {project.detail}
                  </p>
                  <div className="proj__foot">
                    <div className="tags">
                      {project.tags.map((tag) => (
                        <span className="tag" key={tag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="proj__links">
                      {project.video && (
                        <button type="button" className="proj__link-btn" onClick={() => toggleDemo(project.id)}>
                          {demoOpen ? "Hide demo" : "Watch demo ▶"}
                        </button>
                      )}
                      {project.article && <a href={project.article}>Read the research →</a>}
                      {project.site && (
                        <a href={project.site} target="_blank" rel="noreferrer">
                          Try it ↗
                        </a>
                      )}
                      {source && (
                        <a href={source} target="_blank" rel="noreferrer">
                          Source ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>
                {project.video && demoOpen && (
                  <div className="proj__demo" id={`demo-${project.id}`}>
                    <video
                      src={project.video}
                      poster={project.image}
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                      aria-label={`${project.title} demo recording`}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <h2 className="sect">
          Other repositories
          {remaining.length > 0 && <small>{remaining.length}</small>}
        </h2>
        {loading && <p className="empty">Loading repositories from GitHub…</p>}
        {error && (
          <p className="empty">
            GitHub didn't respond. The full list is on{" "}
            <a href={profile.github} target="_blank" rel="noreferrer">
              github.com/{profile.githubUser}
            </a>
            .
          </p>
        )}
        {remaining.length > 0 && <RepoList repos={remaining} />}
      </div>

      <footer className="app__status">
        <span>
          {featured.length + remaining.length} items
        </span>
        <span>github.com/{profile.githubUser}</span>
      </footer>
    </div>
  );
}
