"use client";

import React from "react";
import { PageLayout } from "@/components/PageLayout";
import { SplitserOverviewWidget } from "@/components/SplitserOverviewWidget";

export default function SplitserPageClient() {
	return (
		<PageLayout className="space-y-5">
			<SplitserOverviewWidget />
		</PageLayout>
	);
}
