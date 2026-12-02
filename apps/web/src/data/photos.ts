import type { PhotoCollection } from "@/app/types/portfolio";

export const collections: readonly PhotoCollection[] = [
	{
		id: "test",
		title: "Test",
		layout: "featured",
		photos: [
			{
				id: "223a2273a",
				srcUrl: "https://photos.louismau.com/223A2273.jpg",
				alt: "223A2273",
			},
			{
				id: "223a2273b",
				srcUrl: "https://photos.louismau.com/223A2273.jpg",
				alt: "223A2273",
			},
		],
	},
	{
		id: "test2",
		title: "Test2",
		layout: "grid",
		photos: [
			{
				id: "223a22731",
				srcUrl: "https://photos.louismau.com/223A2194-2.png",
				alt: "223A2273g",
			},
			{
				id: "223a22732",
				srcUrl: "https://photos.louismau.com/223A2194-2.png",
				alt: "223A2273g",
			},
		],
	},
];
