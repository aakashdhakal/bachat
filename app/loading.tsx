import React from "react";
import { PageLayout } from "@/components/PageLayout";
import { PageLoadingState } from "@/components/PageLoadingState";

export default function Loading() {
	return (
		<PageLayout>
			<PageLoadingState
				title="Loading"
				subtitle="Updating balances and transactions"
			/>
		</PageLayout>
	);
}
