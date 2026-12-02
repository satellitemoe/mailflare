import { NextResponse } from "next/server";

function disabled() {
	return NextResponse.json({ error: "Application updates are disabled" }, { status: 410 });
}

export const GET = disabled;
export const POST = disabled;
export const PATCH = disabled;
