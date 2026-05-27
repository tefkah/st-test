import { withHasPermission } from "@/auth/auth"
import { type CreatorUpdate, updateCreator } from "@/database/creators"
import { type UUID } from "@/uuid"

type Params = Promise<{
  uuid: UUID
}>

export const PUT = withHasPermission<Params>("bookUpdate")(async (
  request,
  context,
) => {
  const { uuid } = await context.params
  const body = (await request.json()) as CreatorUpdate

  const update: CreatorUpdate = {}
  if (typeof body.name === "string") update.name = body.name
  if (typeof body.fileAs === "string") update.fileAs = body.fileAs

  const updated = await updateCreator(uuid, update)
  return Response.json(updated)
})
