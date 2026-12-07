import {
	isPhotoWidth,
	type PhotoWidth,
	resolvePhotoSource,
} from "@/lib/photo-images";

type ImageRequestInit = RequestInit & {
	cf: {
		image: {
			fit: "scale-down";
			format: "avif" | "jpeg" | "webp";
			width: PhotoWidth;
		};
	};
};

function selectFormat(accept: string | null) {
	if (accept?.includes("image/avif")) return "avif" as const;
	if (accept?.includes("image/webp")) return "webp" as const;
	return "jpeg" as const;
}

function imageHeaders(request: Request) {
	const headers = new Headers();
	const accept = request.headers.get("Accept");
	if (accept) headers.set("Accept", accept);
	for (const name of ["If-Modified-Since", "If-None-Match"]) {
		const value = request.headers.get(name);
		if (value) headers.set(name, value);
	}
	return headers;
}

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ width: string; source: string[] }> },
) {
	const { width: rawWidth, source } = await params;
	const width = Number(rawWidth);
	const photoUrl = resolvePhotoSource(`/${source.join("/")}`);
	if (!isPhotoWidth(width) || !photoUrl) {
		return new Response("Not found", { status: 404 });
	}

	const options: ImageRequestInit = {
		headers: imageHeaders(request),
		cf: {
			image: {
				fit: "scale-down",
				format: selectFormat(request.headers.get("Accept")),
				width,
			},
		},
	};
	const image = await fetch(photoUrl, options);
	const headers = new Headers(image.headers);
	headers.set("Cache-Control", "public, max-age=604800, immutable");
	headers.set("X-Content-Type-Options", "nosniff");

	return new Response(image.body, {
		status: image.status,
		statusText: image.statusText,
		headers,
	});
}
