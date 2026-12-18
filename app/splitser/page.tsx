import type { Metadata } from "next";
import SplitserPage from "./SplitserPage";

export const metadata: Metadata = {
	title: "Splitser - Bachat",
	description:
		"View shared expenses, group balances, and settlements from Splitser.",
};

export default function Page() {
	return <SplitserPage />;
}
