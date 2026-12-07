"use client";

import { ImageBrokenIcon } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import type { PortfolioImage as ImageData } from "@/app/types/portfolio";
import * as ImageZoom from "@/components/ui/image-zoom";
import { getResponsivePhotoSource } from "@/lib/photo-images";
import styles from "./portfolio.module.css";

export function Photo({
	image,
	sizes,
	crop = false,
	objectPosition,
	zoom = true,
}: {
	image: ImageData;
	sizes: string;
	crop?: boolean;
	objectPosition?: string;
	zoom?: boolean;
}) {
	const [failed, setFailed] = useState(false);
	const responsiveSource = getResponsivePhotoSource(image.srcUrl);
	const placeholderStyle =
		!crop && image.width && image.height
			? { aspectRatio: `${image.width} / ${image.height}` }
			: undefined;

	return (
		<div
			className={`${styles.media} ${crop ? styles.cropped : ""}`}
			style={placeholderStyle}
		>
			{failed ? (
				<div role="img" aria-label={image.alt} className={styles.imageFallback}>
					<ImageBrokenIcon size={28} aria-hidden />
					<span aria-hidden>Image unavailable</span>
				</div>
			) : !zoom ? (
				<img
					src={responsiveSource.src}
					srcSet={responsiveSource.srcSet}
					alt={image.alt}
					sizes={sizes}
					loading="lazy"
					decoding="async"
					width={image.width}
					height={image.height}
					style={{
						width: "100%",
						height: crop ? "100%" : "auto",
						objectFit: crop ? "cover" : "contain",
						objectPosition,
					}}
					onError={() => setFailed(true)}
				/>
			) : (
				<ImageZoom.Root>
					<ImageZoom.Trigger className={styles.photoZoomTrigger}>
						<ImageZoom.Image
							src={responsiveSource.src}
							srcSet={responsiveSource.srcSet}
							alt={image.alt}
							sizes={sizes}
							loading="lazy"
							decoding="async"
							width={image.width}
							height={image.height}
							data-zoom-src={responsiveSource.zoomSrc}
							className={styles.photoZoomImage}
							style={{
								objectFit: crop ? "cover" : "contain",
								objectPosition,
							}}
							onError={() => setFailed(true)}
						/>
					</ImageZoom.Trigger>
				</ImageZoom.Root>
			)}
		</div>
	);
}
