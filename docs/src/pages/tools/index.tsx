import type { OPDSError } from "@storyteller-platform/opds"
import type { validate } from "@storyteller-platform/opds/validate"
import CodeBlock from "@theme/CodeBlock"
import Layout from "@theme/Layout"
import React, { useEffect, useState } from "react"

const importOpdsValidator = () =>
  import("@storyteller-platform/opds/validate/ajv").then((mod) => {
    console.log(mod)
    return mod.validate
  })

export default function ToolsPage(): JSX.Element {
  const [validateFeed, setValidateFeed] = useState<typeof validate>(undefined)

  useEffect(() => {
    void importOpdsValidator().then((validate) => {
      console.log("validate", validate)
      setValidateFeed(validate)
    })
  }, [])

  const [errors, setErrors] = useState<OPDSError[] | null>(null)
  const [feed, setFeed] = useState<unknown | null>(null)

  console.log("validateFeed", validateFeed)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.target as HTMLFormElement)
    const opds = formData.get("opds") as string
    const username = formData.get("username") as string
    const password = formData.get("password") as string

    const feed = await fetch(opds, {
      headers: {
        Authorization: `Basic ${btoa(`${username}:${password}`)}`,
      },
    }).then((res) => res.json())

    const validate = await importOpdsValidator()
    validate(feed)
    console.log(validate.errors)
    setErrors(validate.errors ?? [])
    setFeed(feed)
  }

  return (
    <Layout>
      <main className="container">
        <div>Tools</div>
        <form onSubmit={handleSubmit}>
          <input
            type="url"
            name="opds"
            value={"http://localhost:8001/opds/v2"}
          />
          <input
            type="text"
            name="username"
            placeholder="Username"
            value="goldenera"
          />
          <input
            type="password"
            name="password"
            placeholder="Password"
            value="GoldenEra1!"
          />
          <button type="submit">Validate</button>
        </form>
        {errors && !errors.length ? (
          <span>No errors</span>
        ) : (
          <pre>{JSON.stringify(errors, null, 2)}</pre>
        )}
        {feed && (
          <CodeBlock language="json">{JSON.stringify(feed, null, 2)}</CodeBlock>
        )}
      </main>
    </Layout>
  )
}
