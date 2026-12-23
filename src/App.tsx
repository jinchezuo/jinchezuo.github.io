import { useEffect, useMemo, useRef, useState } from "react"
import { CanvasText } from "@/components/ui/canvas-text"
import { LiquidGlass } from "@/components/ui/liquid-glass"
import { Notch, type NotchItem } from "@/components/ui/notch"
import { LakeBackground } from "@/components/LakeBackground"
import { SquircleFrame, SquircleImage } from "@/components/SquircleFrame"
import { answers, skills } from "@/data/content"

const pills = [
  ["cando", "What can you do?"],
  ["hire", "Why hire you?"],
  ["start", "When can you start?"],
  ["project", "Show me your best project"],
] as const

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReduced(media.matches)
    update()
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])
  return reduced
}

export function App() {
  const reducedMotion = usePrefersReducedMotion()
  const [messages, setMessages] = useState<string[]>([
    "Hi, I’m Larry. Pick a question — I’ll keep it short.",
  ])
  const [typed, setTyped] = useState("")
  const [openSkill, setOpenSkill] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const portraitRef = useRef<HTMLButtonElement>(null)
  const typeTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (typeTimer.current) window.clearTimeout(typeTimer.current)
    }
  }, [])

  function ask(key: string) {
    const answer = answers[key]
    if (!answer) return
    if (typeTimer.current) window.clearTimeout(typeTimer.current)
    setTyped("")
    setMessages((prev) => [...prev, answer])
    if (reducedMotion) {
      setTyped(answer)
      return
    }
    let i = 0
    const tick = () => {
      i += 1
      setTyped(answer.slice(0, i))
      if (i < answer.length) {
        typeTimer.current = window.setTimeout(tick, 16)
      }
    }
    tick()
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText("zjc1160.vic@gmail.com")
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  const notchItems: NotchItem[] = useMemo(
    () => [
      {
        id: "jump",
        label: "Jump to",
        showValue: true,
        options: [
          { id: "projects", label: "Projects" },
          { id: "experience", label: "Experience" },
          { id: "skills", label: "Skills" },
          { id: "contact", label: "Contact" },
        ],
        onChange: (id) => {
          document.getElementById(id)?.scrollIntoView({
            behavior: reducedMotion ? "auto" : "smooth",
          })
        },
      },
    ],
    [reducedMotion]
  )

  return (
    <div className="page">
      <LakeBackground src="/assets/lake-bg.jpg" reducedMotion={reducedMotion} />
      <div className="page-scrim" />

      <header className="nav-wrap">
        <LiquidGlass
          className="nav-glass"
          radius={24}
          scale={26}
          aberration={2}
          bevelDepth={12}
          frost={0.42}
          tint={0.18}
        >
          <nav className="nav" aria-label="Main">
            <a className="nav-brand" href="#top">
              <SquircleImage
                src="/assets/profile.jpg"
                alt=""
                radius={8}
                className="nav-avatar"
              />
              <span>Larry Zuo</span>
            </a>
            <div className="nav-links">
              <a href="#projects">Projects</a>
              <a href="#experience">Experience</a>
              <a href="#contact">Contact</a>
            </div>
          </nav>
        </LiquidGlass>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <h1>Jincheng (Larry) Zuo</h1>
            <p className="positioning">
              MSc in AI-Driven Innovation @ CityU Hong Kong — LLM applications,
              data analysis &amp; document automation
            </p>
            <p className="key-numbers">
              {reducedMotion ? (
                <strong>97%</strong>
              ) : (
                <CanvasText
                  text="97%"
                  className="hero-canvas-text"
                  backgroundClassName="bg-white"
                  colors={[
                    "rgba(186, 230, 253, 1)",
                    "rgba(125, 211, 252, 0.9)",
                    "rgba(224, 242, 254, 0.85)",
                    "rgba(56, 189, 248, 0.7)",
                  ]}
                  lineGap={3}
                  animationDuration={18}
                  curveIntensity={18}
                />
              )}{" "}
              processing time cut <span aria-hidden="true">·</span>{" "}
              <strong>3</strong> AI projects led
            </p>
            <div className="hero-actions">
              <LiquidGlass
                className="cv-glass"
                radius={999}
                scale={24}
                aberration={1.5}
                bevelDepth={10}
                frost={0.4}
                tint={0.2}
              >
                <a className="btn-primary" href="/assets/Jincheng-Zuo-CV.pdf" download>
                  Download CV
                </a>
              </LiquidGlass>
              <span className="text-links">
                <a href="mailto:zjc1160.vic@gmail.com">Email</a>
                <a
                  href="https://www.linkedin.com/in/larry-zuo-49b40a437/"
                  target="_blank"
                  rel="noopener"
                >
                  LinkedIn
                </a>
                <a href="https://github.com/jinchezuo" target="_blank" rel="noopener">
                  GitHub
                </a>
                <a
                  href="https://hk.jobsdb.com/profiles/jincheng-zuo-gpxvpxtvj6"
                  target="_blank"
                  rel="noopener"
                >
                  JobsDB
                </a>
              </span>
            </div>
            <p className="note">
              Available from January 2027 · IANG visa, no sponsorship required
            </p>
          </div>

          <div className="hero-side">
            <button
              ref={portraitRef}
              type="button"
              className="portrait-button"
              aria-label="Portrait of Jincheng (Larry) Zuo. Click to ripple the lake."
              onClick={() => {
                const node = portraitRef.current
                if (!node) return
                const rect = node.getBoundingClientRect()
                window.dispatchEvent(
                  new PointerEvent("pointerdown", {
                    clientX: rect.left + rect.width / 2,
                    clientY: rect.top + rect.height / 2,
                    bubbles: true,
                  })
                )
              }}
            >
              <SquircleFrame
                radius={24}
                padding={8}
                className="portrait-frame"
                borderColor="rgba(255,255,255,0.5)"
              >
                <img
                  className="portrait"
                  src="/assets/profile.jpg"
                  alt="Portrait of Jincheng (Larry) Zuo"
                  width={640}
                  height={640}
                  draggable={false}
                />
              </SquircleFrame>
            </button>

            <LiquidGlass
              className="chat-glass"
              radius={24}
              scale={26}
              aberration={2}
              bevelDepth={12}
              frost={0.45}
              tint={0.18}
              contentClassName="chat"
            >
              <div aria-label="Ask Larry chat">
                <div className="chat-head">
                  <span className="online-dot" aria-hidden="true" />
                  <span className="chat-title">Ask Larry</span>
                  <span className="chat-status">online</span>
                </div>
                <div className="chat-messages" aria-live="polite">
                  {messages.map((message, index) => (
                    <div className="bubble bubble-larry" key={`${message}-${index}`}>
                      {index === messages.length - 1 && typed && index > 0
                        ? typed
                        : message}
                    </div>
                  ))}
                </div>
                <div className="chat-pills">
                  {pills.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className="pill"
                      onClick={() => ask(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="chat-input" aria-hidden="true">
                  Pick a question above ↑
                </div>
              </div>
            </LiquidGlass>
          </div>
        </section>

        <section className="section" aria-label="About">
          <p className="intro">
            Mathematics graduate turned AI builder. I ship LLM systems that
            replace manual document work — measured in hours saved, not demos.
          </p>
          <div className="stats">
            <div className="stat">
              <p className="stat-number">97%</p>
              <p className="stat-caption">
                processing time cut, financial reports at Bank of China Hunan
              </p>
            </div>
            <div className="stat">
              <p className="stat-number">4–5×</p>
              <p className="stat-caption">
                spreadsheet throughput, from 1 to 4–5 sheets per hour
              </p>
            </div>
            <div className="stat">
              <p className="stat-number">3</p>
              <p className="stat-caption">
                AI projects led in one internship, end to end
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="projects">
          <h2>Projects</h2>
          <div className="cards">
            <article className="card">
              <h3>Bank of China — AI document automation</h3>
              <p>
                <span className="card-label">Problem</span> Non-standard financial
                reports took 2–3 hours each to convert from PDF to Excel, with low
                OCR accuracy.
              </p>
              <p>
                <span className="card-label">Method</span> Python pipeline with
                multimodal LLM APIs for visual table recognition, JSON parsing and
                Excel export; LLM spreadsheet editing via custom JSON schema and
                CRUD.
              </p>
              <p>
                <span className="card-label">Result</span> <strong>97% faster</strong>{" "}
                — about 3 hours to 5 minutes per file; throughput up from 1 to 4–5
                sheets per hour.
              </p>
              <ul className="tags">
                <li>Python</li>
                <li>Multimodal LLM APIs</li>
                <li>JSON schema</li>
                <li>Multi-agent platform</li>
              </ul>
            </article>
            <article className="card">
              <h3>Mingjing — policy matching</h3>
              <p>
                <span className="card-label">Problem</span> Consultants match
                changing student profiles against higher-education policies that
                keep changing too.
              </p>
              <p>
                <span className="card-label">Method</span> I built the policy
                store: each reviewed policy as a normalised object, projected into
                four linked views.
              </p>
              <p>
                <span className="card-label">Result</span> Qualification and action
                reports traced to official source, version and time node — the
                consultant decides.
              </p>
              <ul className="tags">
                <li>Policy store</li>
                <li>Source-traced reporting</li>
                <li>Data modelling</li>
              </ul>
            </article>
            <article className="card">
              <h3>EV charging demand &amp; peak forecasting</h3>
              <p>
                <span className="card-label">Problem</span> Forecast next-hour
                charging energy and hourly peaks for Shenzhen stations (1,445
                candidate stations, Apr–Sep 2023).
              </p>
              <p>
                <span className="card-label">Method</span> 200-station pilot,
                September 2023 holdout; Random Forest point forecast vs a fixed
                relative margin (r = 0.10), plus a five-model comparison.
              </p>
              <p>
                <span className="card-label">Result</span> Shortfall hours fell
                from 0.284 to 0.076 under the margin strategy; Random Forest pooled
                test MAE 9.05 kWh.
              </p>
              <ul className="tags">
                <li>Random Forest</li>
                <li>LSTM</li>
                <li>Forecast evaluation</li>
              </ul>
            </article>
            <article className="card">
              <h3>Digital twins — critical review</h3>
              <p>
                <span className="card-label">Problem</span> Do physics-informed
                digital twins beat purely data-driven ones for urban infrastructure
                under tight real-time latency?
              </p>
              <p>
                <span className="card-label">Method</span> Three-axis framework
                (fidelity, synchronisation, decision utility); Web of Science
                screening, 15-study comparison matrix, latency-chain analysis.
              </p>
              <p>
                <span className="card-label">Result</span> 514 unique records
                screened; manuscript passed peer review, supervised by Prof.
                Xiaohan Du.
              </p>
              <ul className="tags">
                <li>Systematic review</li>
                <li>Latency-chain analysis</li>
                <li>Research writing</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="section" id="experience">
          <h2>Experience</h2>
          <div className="timeline">
            <article className="role">
              <h3>Bank of China, Hunan Provincial Branch</h3>
              <p className="role-meta">
                Intern, Technology Innovation Center, Financial Technology
                Department · Jul–Aug 2026
              </p>
              <p>
                Led three AI projects: financial-report structuring, LLM
                spreadsheet editing, and a multi-agent platform deployment from API
                calls to production.
              </p>
            </article>
            <article className="role">
              <h3>Industrial Bank Co., Ltd. (Xiangtan Branch)</h3>
              <p className="role-meta">
                Intern, Technology Post, Comprehensive Department · Jul–Aug 2024
              </p>
              <p>
                Analysed operational data and customer segments; built dashboards
                supporting business decisions. Excellent performance feedback.
              </p>
            </article>
            <article className="role">
              <h3>China Telecom Co., Ltd (Xiangtan Branch)</h3>
              <p className="role-meta">
                Intern, Marketing &amp; Sales Department · Jan–Feb 2024
              </p>
              <p>
                Data collection, customer profiling and daily growth/churn
                reporting across 17 township branches; Python scripts automated
                network-monitoring reports.
              </p>
            </article>
          </div>

          <h2 className="subhead">Education</h2>
          <div className="timeline">
            <article className="role">
              <h3>City University of Hong Kong</h3>
              <p className="role-meta">
                MSc in AI-Driven Innovation · Sep 2026 – Jul 2027 (expected June
                2027)
              </p>
            </article>
            <article className="role">
              <h3>Dalian University of Technology</h3>
              <p className="role-meta">
                BSc in Mathematics and Applied Mathematics · Sep 2022 – Jul 2026
              </p>
            </article>
          </div>
        </section>

        <section className="section" id="skills">
          <h2>Skills</h2>
          <p className="note">Tap a skill — every one comes with evidence.</p>
          {skills.map((group) => (
            <div key={group.group}>
              <h3 className="skill-group">{group.group}</h3>
              <div className="skill-tags">
                {group.items.map(([name, evidence]) => {
                  const open = openSkill === name
                  return (
                    <span className="skill-wrap" key={name}>
                      <button
                        type="button"
                        className="skill"
                        aria-expanded={open}
                        onClick={() => setOpenSkill(open ? null : name)}
                      >
                        {name}
                      </button>
                      {open ? <span className="evidence">{evidence}</span> : null}
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
        </section>

        <section className="section contact" id="contact">
          <h2 className="contact-title">Let’s talk</h2>
          <p className="contact-line">
            <a href="mailto:zjc1160.vic@gmail.com">zjc1160.vic@gmail.com</a>
            <button type="button" className="copy-btn" onClick={copyEmail}>
              {copied ? "Copied" : "Copy"}
            </button>
          </p>
          <p className="text-links contact-links">
            <a
              href="https://www.linkedin.com/in/larry-zuo-49b40a437/"
              target="_blank"
              rel="noopener"
            >
              LinkedIn
            </a>
            <a href="https://github.com/jinchezuo" target="_blank" rel="noopener">
              GitHub
            </a>
            <a
              href="https://hk.jobsdb.com/profiles/jincheng-zuo-gpxvpxtvj6"
              target="_blank"
              rel="noopener"
            >
              JobsDB
            </a>
          </p>
          <p className="note">
            Available from January 2027 · IANG visa, no sponsorship required
          </p>
        </section>
      </main>

      <footer className="footer">
        <p>© 2026 Jincheng (Larry) Zuo · Built with AI, obviously.</p>
      </footer>

      <Notch items={notchItems} position="bottom" reveal={!reducedMotion} />
    </div>
  )
}

export default App
