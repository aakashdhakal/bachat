import React from "react";

export function SplitserIcon({ className = "h-4 w-4", ...props }: React.SVGProps<SVGSVGElement> & { className?: string }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="1em"
			height="1em"
			viewBox="0 0 48 48"
			fill="none"
			className={className}
			{...props}
		>
			<path d="M0 0h48v48H0z" fill="none" />
			<path
				fill="none"
				stroke="currentColor"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth={2}
				d="M25.75 34.6a3.66 3.66 0 0 1-2.58-1.06l-7.46-7.47a3.65 3.65 0 0 1 5.16-5.16l4.88 4.88l11.52-11.51a3.65 3.65 0 1 1 5.16 5.16l-14.09 14.1a3.66 3.66 0 0 1-2.59 1.06"
			/>
			<path
				fill="none"
				stroke="currentColor"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth={2}
				d="M5.57 26.26a3.65 3.65 0 0 1 5.16-5.17l7.47 7.47a3.65 3.65 0 1 1-5.2 5.16Z"
			/>
		</svg>
	);
}
