import {
	DatabaseIcon,
	GithubLogoIcon,
	LockKeyIcon,
	YoutubeLogoIcon,
} from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPreview } from "@/components/portfolio/calendar-preview";
import portfolioStyles from "@/components/portfolio/portfolio.module.css";
import { ResumeButton } from "@/components/portfolio/resume-dialog";
import { Button } from "@/components/ui/button";
import styles from "./page.module.css";

const githubUrl =
	"https://github.com/404uam/louismau.com/tree/main/apps/calendar";

const title = "Calendar Case Study | Louis Mau";
const description =
	"A local-first calendar designed to make time visible without making planning feel like work.";

export const metadata: Metadata = {
	title,
	description,
	openGraph: { title, description, type: "article" },
	twitter: { card: "summary_large_image", title, description },
};

export default function CalendarCaseStudyPage() {
	return (
		<main id="main-content" tabIndex={-1} className={portfolioStyles.content}>
			<header className={styles.hero}>
				<div className={portfolioStyles.pageTopline}>
					<Link href="/software" className={styles.backLink}>
						Software
					</Link>
					<ResumeButton />
				</div>

				<div className={styles.heroCopy}>
					<h1>Calendar</h1>
					<p className={styles.introduction}>{description}</p>
				</div>

				<dl className={styles.facts}>
					<div>
						<dt>Platform</dt>
						<dd>Web & desktop</dd>
					</div>
					<div>
						<dt>Data model</dt>
						<dd>Local-first, remote-sync across device</dd>
					</div>
					<div>
						<dt>Status</dt>
						<dd>Pre-release</dd>
					</div>
				</dl>

				<div className={styles.heroActions}>
					<Button asChild variant="outline" className={styles.actionButton}>
						<a href="#design-story">Read the design story </a>
					</Button>
					<Button asChild className={styles.actionButton}>
						<a href={githubUrl} target="_blank" rel="noopener noreferrer">
							View on GitHub{" "}
							<GithubLogoIcon data-icon="inline-end" aria-hidden />
						</a>
					</Button>
				</div>
			</header>

			<section
				id="demo"
				className={styles.demoSection}
				aria-labelledby="demo-title"
			>
				<div className={styles.sectionIntro}>
					<div>
						<h3 id="demo-title">The Calendar, at a glance.</h3>
					</div>
					<p>
						This lightweight representation mirrors the implemented calendar
						layout and sample information. There are more views for Week, 3-Day,
						and Day.
					</p>
				</div>

				<div className={styles.demoPreview}>
					<div className={styles.demoCanvas} aria-hidden="true">
						<CalendarPreview />
					</div>
				</div>
			</section>

			<article id="design-story" className={styles.article}>
				<header className={styles.articleHeader}>
					<h2>It all started with a YouTube video</h2>
					<p>
						I was watching/listening to the Waveform Podcast, and Marques
						(MKBHD) mentioned his love for organizing his life and the tools
						that could make it even easier. So I thought, how hard could it be?
						Oh boy... Most calendar tools are good at storing events. The harder
						problem is helping someone combine their calendar events, daily
						to-dos, reminders and other random chaos that pops up into a simple,
						manageable application that works without much fiddling.
					</p>
				</header>
				<section id="preamble" className={styles.storySection}>
					<nav className={styles.storyNav} aria-label="Design story sections">
						<span className={styles.storyNavLabel}>Quick links</span>
						<a href="#preamble">Preamble</a>
						<a href="#design-decisions">Design Decisions</a>
						<a href="#architecture">Architecture</a>
						<a href="#future-work">Future Work</a>
					</nav>

					<p className={portfolioStyles.label}>Preamble</p>
					<div className={styles.proseGrid}>
						<h3>What was I thinking?!</h3>
						<a
							href="https://www.youtube.com/watch?v=dUMY3Xhmzjc"
							target="_blank"
							rel="noopener"
						>
							<Button size={"sm"} color="red">
								For the Curious (1:21:40)
								<YoutubeLogoIcon />
							</Button>
						</a>
						<div className={styles.prose}>
							<p>
								I started this project with the naive assumption that with the
								power of AI, this would be a simple task to solve. Fortunately,
								the implementation was fairly straightforward, and it helped
								keep my development skills sharp. But the edge cases, such as
								DST handling when an event straddles when DST kicks in or kicks
								off, or when a user travels to a different timezone, would
								require you to shift all the events and choose how to anchor
								events so you could begin thinking about making a decision. All
								of this will require a deeper dive into the design decisions
								section, as well as the technologies I considered along the way.
							</p>
							<p>
								This project uses TypeScript and Rust as its main languages; for
								storage, I chose IndexedDB, a NoSQL store. I used Next.JS as the
								React framework and router, Tauri for the Rust framework, and
								Shadcn for the design components, along with other open-source
								designs available through Shadcn.
							</p>
						</div>
					</div>
				</section>

				<section id="design-decisions" className={styles.storySection}>
					<p className={portfolioStyles.label}>Design Decisions</p>
					<div className={styles.decisionGrid}>
						<div className={styles.decision}>
							<DatabaseIcon size={22} aria-hidden />
							<h3>Local-first by default</h3>
							<p>
								IndexedDB storage through Dexie keeps the core experience quick
								and available without depending on a remote account just to view
								a schedule. I could have used SQLite, but that would require
								saving a separate file somewhere and packaging it with the
								application. Since Tauri already renders the web app as a
								standalone application, I can rely on IndexedDB being shipped
								and accessible in most modern browsers. This let me focus on how
								CRUD interactions for events and tasks work, rather than how a
								client would sync their events, and save remote storage for a
								later stage in the project.
							</p>
						</div>
						<div className={styles.decision}>
							<LockKeyIcon size={22} aria-hidden />
							<h3>Private before connected</h3>
							<p>
								The baseline is a calendar that belongs to the device. Future
								sync and integrations can be added deliberately instead of being
								a prerequisite for the product to be useful.
							</p>
						</div>
					</div>
				</section>

				<section id="architecture" className={styles.storySection}>
					<p className={portfolioStyles.label}>Architecture</p>
					<div className={styles.proseGrid}>
						<h3>Structured like how Martine Fowler preaches</h3>
						<div className={styles.prose}>
							<p>
								The application uses Next.js and TypeScript for the interface,
								Dexie as the IndexedDB boundary, and Tauri for the desktop
								package. Keeping persistence behind a small domain layer gives
								the visual system room to evolve without making every view
								understand browser storage.
							</p>
							<ol
								className={styles.architecture}
								aria-label="Architecture flow"
							>
								<li>Calendar views</li>
								<li aria-hidden="true">→</li>
								<li>Domain model</li>
								<li aria-hidden="true">→</li>
								<li>Dexie</li>
								<li aria-hidden="true">→</li>
								<li>IndexedDB</li>
							</ol>
						</div>
					</div>
				</section>

				<section id="future-work" className={styles.nextSection}>
					<div>
						<p className={portfolioStyles.label}>Future Work</p>
						<h2>Prove the daily loop before expanding the surface area.</h2>
					</div>
					<p>
						The first public milestone is intentionally narrow: dependable event
						management, readable calendar views, resilient local storage, and a
						portfolio-safe preview. Accounts, cloud sync, and external calendar
						connections come only after that baseline feels complete.
					</p>
				</section>
			</article>

			<footer className={styles.caseStudyFooter}>
				<div>
					<p className={portfolioStyles.label}>Follow the build</p>
					<h2>Explore the source as it develops.</h2>
				</div>
				<Button asChild className={styles.actionButton}>
					<a href={githubUrl} target="_blank" rel="noopener noreferrer">
						Open GitHub
					</a>
				</Button>
			</footer>
		</main>
	);
}
