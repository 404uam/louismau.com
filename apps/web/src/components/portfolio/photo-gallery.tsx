import type { Photo, PhotoCollection } from "@/app/types/portfolio";
import {
	Carousel,
	CarouselContent,
	CarouselItem,
	CarouselNext,
	CarouselPrevious,
} from "@/components/ui/carousel";
import { visibleCollections } from "@/lib/portfolio";
import { Photo as PhotoComponent } from "./photo";
import styles from "./portfolio.module.css";

function PhotoFigure({
	photo,
	featured = false,
}: {
	photo: Photo;
	featured?: boolean;
}) {
	return (
		<figure className={styles.photo}>
			<PhotoComponent
				image={photo}
				crop={featured}
				objectPosition={photo.objectPosition}
				sizes="(min-width: 1536px) 21rem, (min-width: 1024px) calc((100vw - 28rem) / 3), (min-width: 768px) calc((100vw - 10rem) / 2), (min-width: 640px) calc(100vw - 10rem), calc(100vw - 3rem)"
			/>
			{photo.caption ? <figcaption>{photo.caption}</figcaption> : null}
		</figure>
	);
}

export function PhotoGallery({
	collections,
}: {
	collections: readonly PhotoCollection[];
}) {
	const visible = visibleCollections(collections);
	if (visible.length === 0)
		return (
			<section
				className={styles.emptyState}
				aria-labelledby="collections-heading"
			>
				<h2 id="collections-heading" className={styles.label}>
					Collections
				</h2>
				<p>Collections will appear here as they are added.</p>
			</section>
		);
	return (
		<>
			<nav
				aria-label="Photography collections"
				className={styles.collectionIndex}
			>
				<a href="#main-content">All photographs</a>
				{visible.map((collection) => (
					<a key={collection.id} href={`#collection-${collection.id}`}>
						{collection.title}
					</a>
				))}
			</nav>
			{visible.map((collection) => {
				const hasMultiplePhotos = collection.photos.length > 1;
				return (
					<section
						key={collection.id}
						id={`collection-${collection.id}`}
						className={styles.collection}
						aria-labelledby={`collection-title-${collection.id}`}
					>
						<header className={styles.collectionHeader}>
							<h2 id={`collection-title-${collection.id}`}>
								{collection.title}
							</h2>
							{collection.description ? <p>{collection.description}</p> : null}
						</header>
						<Carousel
							className={styles.photoCarousel}
							aria-label={`${collection.title} photo carousel`}
							opts={{
								align: "start",
								loop: hasMultiplePhotos,
							}}
						>
							<CarouselContent className={styles.photoCarouselContent}>
								{collection.photos.map((photo, index) => (
									<CarouselItem
										className="md:basis-1/2 lg:basis-1/3"
										key={photo.id}
									>
										<PhotoFigure
											photo={photo}
											featured={
												collection.layout === "featured" &&
												collection.photos.length >= 3 &&
												index < 3
											}
										/>
									</CarouselItem>
								))}
							</CarouselContent>
							{hasMultiplePhotos ? (
								<>
									<CarouselPrevious className="hidden sm:inline-flex" />
									<CarouselNext className="hidden sm:inline-flex" />
								</>
							) : null}
						</Carousel>
					</section>
				);
			})}
		</>
	);
}
