import {
	EnvelopeIcon,
	GithubLogoIcon,
	InstagramLogoIcon,
	LinkedinLogoIcon,
} from "@phosphor-icons/react/dist/ssr";
import {
	EMAIL_URL,
	GITHUB_URL,
	LINKEDIN_URL,
	PHOTOGRAPHY_INSTAGRAM_URL,
} from "@/consts";
import styles from "./portfolio.module.css";

const links = [
	{
		href: GITHUB_URL,
		label: "GitHub (opens in a new tab)",
		icon: GithubLogoIcon,
	},
	{
		href: LINKEDIN_URL,
		label: "LinkedIn (opens in a new tab)",
		icon: LinkedinLogoIcon,
	},
	{
		href: PHOTOGRAPHY_INSTAGRAM_URL,
		label: "Photography Instagram (opens in a new tab)",
		icon: InstagramLogoIcon,
	},
	{ href: EMAIL_URL, label: "Email Louis Mau", icon: EnvelopeIcon },
];

export function SocialLinks() {
	return (
		<ul aria-label="Social and contact links" className={styles.socialLinks}>
			{links.map(({ href, label, icon: Icon }) => (
				<li key={href}>
					<a
						href={href}
						aria-label={label}
						target={href === EMAIL_URL ? undefined : "_blank"}
						rel={href === EMAIL_URL ? undefined : "noopener noreferrer"}
					>
						<Icon size={20} weight="light" aria-hidden />
					</a>
				</li>
			))}
		</ul>
	);
}
