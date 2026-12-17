import { NextResponse } from "next/server"
import { z } from "zod"

import { jsonError, requireUser } from "@/lib/api"
import { getMeeting, renameMeeting, renameMeetingSchema } from "@/lib/meetings/service"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { userId } = await requireUser()
    const { id } = await context.params
    const meeting = await getMeeting(userId, id)
    return NextResponse.json({ meeting })
  } catch (error) {
    return jsonError(error)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { userId } = await requireUser()
    const { id } = await context.params
    const body = renameMeetingSchema.parse(await request.json())
    const meeting = await renameMeeting(userId, id, body)
    return NextResponse.json({ meeting })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Invalid meeting title." },
        { status: 400 }
      )
    }
    return jsonError(error)
  }
}
