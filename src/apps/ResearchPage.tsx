import { useEffect, useState, type ReactNode } from "react";

type ResearchTheme = "light" | "dark";

export function Figure({
  number,
  src,
  alt,
  children,
  panoramic = false,
}: {
  number: number;
  src: string;
  alt: string;
  children: React.ReactNode;
  panoramic?: boolean;
}) {
  return (
    <figure className={`research-figure${panoramic ? " research-figure--panoramic" : ""}`}>
      <a className="research-figure__media" href={src} target="_blank" rel="noreferrer" aria-label={`Open Figure ${number} at full size`}>
        <img src={src} alt={alt} loading="lazy" />
      </a>
      <figcaption><strong>Figure {number}.</strong> {children}</figcaption>
    </figure>
  );
}

export function ResultsTable({
  caption,
  headers,
  rows,
}: {
  caption: string;
  headers: string[];
  rows: string[][];
}) {
  return (
    <div className="research-table-scroll">
      <table className="research-table">
        <caption>{caption}</caption>
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>{row.map((cell, index) => <td key={`${row[0]}-${index}`}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CodeBlock({ label, children }: { label: string; children: string }) {
  return (
    <figure className="research-codeblock">
      <figcaption>{label}</figcaption>
      <pre><code>{children.trim()}</code></pre>
    </figure>
  );
}

interface ResearchPageProps {
  title: string;
  subtitle: string;
  category: string;
  date: string;
  hardware: string;
  repo: string;
  paper: string;
  paperLabel: string;
  contents: [string, string][];
  children: ReactNode;
}

export function ResearchPage({
  title, subtitle, category, date, hardware, repo, paper, paperLabel, contents, children,
}: ResearchPageProps) {
  const [theme, setTheme] = useState<ResearchTheme>(() => {
    const savedTheme = localStorage.getItem("cuda-research-theme");
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    localStorage.setItem("cuda-research-theme", theme);
  }, [theme]);

  const links = contents.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>);

  return (
    <div className="research-page" data-research-theme={theme}>
      <header className="research-site-header">
        <a href="/" className="research-wordmark">Arwin Karir</a>
        <nav aria-label="Article links">
          <a href={paper} target="_blank" rel="noreferrer">{paperLabel}</a>
          <a href={repo} target="_blank" rel="noreferrer">GitHub</a>
          <button
            className="research-theme-toggle"
            type="button"
            onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
          >
            {theme === "light" ? "Dark mode" : "Light mode"}
          </button>
        </nav>
      </header>

      <main>
        <header className="research-hero">
          <p className="research-kicker">{category} · Research note</p>
          <h1>{title}</h1>
          <p className="research-subtitle">{subtitle}</p>
          <div className="research-byline">
            <span>By <strong>Arwin Karir</strong></span>
            <span>{date}</span>
            <span>{hardware}</span>
          </div>
        </header>

        <div className="research-layout">
          <aside className="research-toc" aria-label="Table of contents">
            <p>Contents</p>
            {links}
          </aside>
          <details className="research-toc-mobile">
            <summary>Contents</summary>
            <nav aria-label="Table of contents">{links}</nav>
          </details>

          <article className="research-article">
            {children}
          </article>
        </div>
      </main>

      <footer className="research-footer">
        <span>© 2026 Arwin Karir</span>
        <a href="/">Return to arwink.me</a>
      </footer>
    </div>
  );
}
