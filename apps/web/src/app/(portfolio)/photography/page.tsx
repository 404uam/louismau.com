import type { Metadata } from "next";
import { PhotoGallery } from "@/components/portfolio/photo-gallery";
import styles from "@/components/portfolio/portfolio.module.css";
import { collections } from "@/data/photos";

const title = "Photographs by Louis Mau";
const description = "Photographs by Louis Mau.";
export const metadata: Metadata = {
	title,
	description,
	openGraph: { title, description, type: "website" },
	twitter: { card: "summary_large_image", title, description },
};

export default function PhotographyPage() {
	return (
		<main id="main-content" tabIndex={-1} className={styles.content}>
			<header className={styles.pageHeader}>
				<div className={styles.pageHeading}>
					<h1>{title}</h1>
				</div>
			</header>
			<PhotoGallery collections={collections} />
		</main>
	);
}
