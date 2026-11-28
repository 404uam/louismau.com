import {
	DatabaseIcon,
	GithubLogoIcon,
	LayoutIcon,
	LockKeyIcon,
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
					<h2>
						A calendar should reduce decisions, not add another dashboard.
					</h2>
					<p>
						Most calendar tools are good at storing time. The harder problem is
						helping someone understand it at a glance. This project explores how
						much the interface can remove while preserving the detail power
						users need.
					</p>
				</header>

				<nav className={styles.storyNav} aria-label="Design story sections">
					<a href="#preamble">Preamble</a>
					<a href="#design-decisions">Design Decisions</a>
					<a href="#architecture">Architecture</a>
					<a href="#future-work">Future Work</a>
				</nav>

				<section id="preamble" className={styles.storySection}>
					<p className={portfolioStyles.label}>Preamble</p>
					<div className={styles.proseGrid}>
						<h3>Start with attention.</h3>
						<div className={styles.prose}>
							<p>
								The visual language is intentionally quiet: strong typographic
								hierarchy, restrained color, and one clear moment of emphasis
								for the current date. Events should support the day instead of
								turning the month into a wall of labels.
							</p>
							<p>
								The same principle shapes the product model. A person should be
								able to open the calendar, find the next relevant decision, and
								continue with their day without configuring a system first.
							</p>
							<p>
								The portfolio preview uses a fixed sample month rather than real
								personal data. It demonstrates the completed layout without
								requesting permissions, creating an account, or accessing
								IndexedDB.
							</p>
						</div>
					</div>
				</section>

				<section id="design-decisions" className={styles.storySection}>
					<p className={portfolioStyles.label}>Design Decisions</p>
					<div className={styles.decisionGrid}>
						<div className={styles.decision}>
							<LayoutIcon size={22} aria-hidden />
							<h3>One surface, four time scales</h3>
							<p>
								Month, week, 3-day, and day views share the same navigation and
								event language. The user changes perspective without relearning
								the interface.
							</p>
						</div>
						<div className={styles.decision}>
							<DatabaseIcon size={22} aria-hidden />
							<h3>Local-first by default</h3>
							<p>
								IndexedDB storage through Dexie keeps the core experience quick
								and available without depending on a remote account just to view
								a schedule.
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
						<h3>Simple at the edge, structured underneath.</h3>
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
