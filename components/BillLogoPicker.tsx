"use client";

import React, { useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload, Link2, Trash2 } from "lucide-react";
import { BillLogo } from "./BillLogo";
import { toast } from "@/components/ui/toast";

interface BillLogoPickerProps {
	value?: string;
	onChange: (logoUrl: string) => void;
	billName?: string;
}

export function BillLogoPicker({
	value = "",
	onChange,
	billName = "",
}: BillLogoPickerProps) {
	const [showUrlInput, setShowUrlInput] = useState(false);
	const [urlInputValue, setUrlInputValue] = useState("");
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		// Check size limit (< 2MB)
		if (file.size > 2 * 1024 * 1024) {
			toast.add({
				title: "Image too large",
				description: "Choose an image under 2 MB.",
				type: "error",
			});
			return;
		}

		const reader = new FileReader();
		reader.onload = (event) => {
			const base64 = event.target?.result as string;
			if (base64) {
				onChange(base64);
			}
		};
		reader.readAsDataURL(file);
	};

	const handleApplyUrl = () => {
		if (urlInputValue.trim()) {
			onChange(urlInputValue.trim());
			setShowUrlInput(false);
			setUrlInputValue("");
		}
	};

	return (
		<div className="space-y-1.5">
			<Label>
				Logo <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
			</Label>

			{/* Preview and Action Buttons */}
			<div className="flex items-center gap-3">
				<BillLogo
					logo={value || undefined}
					name={billName || "Custom"}
					size={40}
					className="shrink-0"
				/>

				<div className="flex flex-1 flex-wrap items-center gap-2">
					<input
						type="file"
						ref={fileInputRef}
						onChange={handleFileUpload}
						accept="image/*"
						className="hidden"
					/>

					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => fileInputRef.current?.click()}>
						<Upload />
						Upload
					</Button>

					<Button
						type="button"
						variant="ghost"
						size="sm"
						aria-expanded={showUrlInput}
						onClick={() => setShowUrlInput(!showUrlInput)}>
						<Link2 />
						Use a URL
					</Button>

					{value ?
						<Button
							type="button"
							variant="ghost"
							size="icon-sm"
							onClick={() => onChange("")}
							aria-label="Remove logo"
							title="Remove logo">
							<Trash2 />
						</Button>
					:	null}
				</div>
			</div>

			{showUrlInput && (
				<div className="flex gap-2 pt-1">
					<Input
						type="url"
						placeholder="https://example.com/logo.png"
						value={urlInputValue}
						onChange={(e) => setUrlInputValue(e.target.value)}
						className="flex-1"
					/>
					<Button
						type="button"
						variant="outline"
						onClick={handleApplyUrl}>
						Apply
					</Button>
				</div>
			)}
		</div>
	);
}
