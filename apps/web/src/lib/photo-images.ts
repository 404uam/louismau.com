import { collections } from "@/data/photos";

const photoHost = "photos.louismau.com";
export const photoWidths = [
	320, 480, 640, 768, 1024, 1366, 1600, 1920,
] as const;

export type PhotoWidth = (typeof photoWidths)[number];

const photoSourcesByPath = new Map(
	collections.flatMap((collection) =>
		collection.photos.flatMap((photo) => {
			const source = parsePhotoUrl(photo.srcUrl);
			return source ? [[source.pathname, photo.srcUrl] as const] : [];
		}),
	),
);

function parsePhotoUrl(srcUrl: string) {
	if (!URL.canParse(srcUrl)) return null;
	const source = new URL(srcUrl);
	return source.protocol === "https:" &&
		source.hostname === photoHost &&
		!source.pathname.startsWith("/cdn-cgi/image/")
		? source
		: null;
}

export function resolvePhotoSource(pathname: string) {
	return photoSourcesByPath.get(pathname);
}

export function isPhotoWidth(width: number): width is PhotoWidth {
	return photoWidths.some((candidate) => candidate === width);
}

export function getResponsivePhotoSource(srcUrl: string) {
	const source = parsePhotoUrl(srcUrl);
	if (!source || resolvePhotoSource(source.pathname) !== srcUrl) {
		return { src: srcUrl, srcSet: undefined, zoomSrc: srcUrl };
	}

	return {
		src: `/photo/1024${source.pathname}`,
		srcSet: photoWidths
			.map((width) => `/photo/${width}${source.pathname} ${width}w`)
			.join(", "),
		zoomSrc: `/photo/1920${source.pathname}`,
	};
}
