import type { PhotoCollection } from "@/app/types/portfolio";

export const collections: readonly PhotoCollection[] = [
	{
		id: "japan",
		title: "Japan",
		description: "Photos of Japan",
		layout: "grid",
		photos: [
			{
				id: "223a0457-c97fe1db2c",
				srcUrl: "https://photos.louismau.com/japan/223a0457-c97fe1db2c.jpg",
				alt: "223A0457",
			},
			{
				id: "223a0228-376ae82452",
				srcUrl: "https://photos.louismau.com/japan/223a0228-376ae82452.jpg",
				alt: "223A0228",
			},
			{
				id: "223a0367-2-51506ca429",
				srcUrl: "https://photos.louismau.com/japan/223a0367-2-51506ca429.jpg",
				alt: "223A0367 2",
			},
			{
				id: "223a0508-c7ab444810",
				srcUrl: "https://photos.louismau.com/japan/223a0508-c7ab444810.jpg",
				alt: "223A0508",
			},
		],
	},
];
