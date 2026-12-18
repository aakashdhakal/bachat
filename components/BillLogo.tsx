"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
	Tv,
	Music,
	Wifi,
	Zap,
	Droplets,
	Home,
	Dumbbell,
	Shield,
	Smartphone,
	GraduationCap,
	Car,
	Utensils,
	ShoppingBag,
	Cloud,
	Film,
	Flame,
	Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface BillLogoProps {
	billType?: string;
	name?: string;
	provider?: string;
	logo?: string;
	size?: number;
	className?: string;
	imageClassName?: string;
}

// Neutral icons only: brand colour is reserved for actions/status.
const PRESET_NAME_ICONS: Record<string, React.ElementType> = {
	netflix: Film,
	spotify: Music,
	prime: Tv,
	youtube: Tv,
	hotstar: Tv,
	water: Droplets,
	khanepani: Droplets,
	electricity: Zap,
	nea: Zap,
	internet: Wifi,
	wifi: Wifi,
	worldlink: Wifi,
	vianet: Wifi,
	subisu: Wifi,
	rent: Home,
	home: Home,
	gym: Dumbbell,
	fitness: Dumbbell,
	insurance: Shield,
	phone: Smartphone,
	mobile: Smartphone,
	ncell: Smartphone,
	ntc: Smartphone,
	education: GraduationCap,
	college: GraduationCap,
	school: GraduationCap,
	car: Car,
	fuel: Flame,
	food: Utensils,
	dining: Utensils,
	shopping: ShoppingBag,
	cloud: Cloud,
	aws: Cloud,
	github: Cloud,
};

export function BillLogo({
	billType,
	name = "",
	provider = "",
	logo,
	size = 36,
	className,
	imageClassName,
}: BillLogoProps) {
	const [imageError, setImageError] = useState(false);

	// 1. Built-in special brand logos
	if (billType === "nea") {
		return (
			<div
				className={cn(
					"relative shrink-0 flex items-center justify-center bg-transparent",
					className,
				)}
				style={{ width: size, height: size }}>
				<Image
					src="/logos/nea.png"
					alt="NEA"
					width={size}
					height={size}
					className={cn("object-contain w-full h-full", imageClassName)}
					onError={() => setImageError(true)}
				/>
			</div>
		);
	}

	if (billType === "worldlink") {
		return (
			<div
				className={cn(
					"relative shrink-0 flex items-center justify-center bg-transparent",
					className,
				)}
				style={{ width: size, height: size }}>
				<Image
					src="/logos/worldlink.png"
					alt="WorldLink"
					width={size}
					height={size}
					className={cn("object-contain w-full h-full", imageClassName)}
					onError={() => setImageError(true)}
				/>
			</div>
		);
	}

	// 2. Custom provided logo URL or Base64
	if (logo && !imageError) {
		return (
			<div
				className={cn(
					"relative shrink-0 flex items-center justify-center bg-transparent",
					className,
				)}
				style={{ width: size, height: size }}>
				<img
					src={logo}
					alt={name || "Bill Logo"}
					className={cn("w-full h-full object-contain", imageClassName)}
					onError={() => setImageError(true)}
				/>
			</div>
		);
	}

	// 3. Name or Provider keyword match, else a generic receipt icon
	const searchStr = `${name} ${provider}`.toLowerCase();
	const matched = Object.entries(PRESET_NAME_ICONS).find(([key]) =>
		searchStr.includes(key),
	);
	const IconComponent = matched ? matched[1] : Receipt;

	return (
		<div
			className={cn(
				"shrink-0 flex items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
				className,
			)}
			style={{ width: size, height: size }}>
			<IconComponent
				aria-hidden
				style={{
					width: Math.round(size * 0.5),
					height: Math.round(size * 0.5),
				}}
			/>
		</div>
	);
}
