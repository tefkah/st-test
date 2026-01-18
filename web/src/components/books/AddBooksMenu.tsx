import { Button, type ButtonVariant, Menu } from "@mantine/core"
import {
  IconBookUpload,
  IconBooks,
  IconCirclePlus,
  IconFileImport,
} from "@tabler/icons-react"
import { useState } from "react"

import { type DirectoryFileEntry } from "@/actions/listDirectoryAction"
import { type Collection } from "@/database/collections"
import { useCreateBookMutation } from "@/store/api"

import { AddBooksModal } from "./modals/AddBooksModal"
import { ImportServerBooksModal } from "./modals/ImportServerBooksModal"
import { UploadBooksModal } from "./modals/UploadBooksModal"

interface Props {
  className?: string
  variant?: ButtonVariant
  collection?: Collection | undefined
}

export function AddBooksMenu({ className, variant, collection }: Props) {
  const [isAddBooksModalOpen, setIsAddBooksModalOpen] = useState(false)
  const [isUploadBooksModalOpen, setIsUploadBooksModalOpen] = useState(false)
  const [isImportBooksModalOpen, setIsImportBooksModalOpen] = useState(false)

  const [createBookMutation] = useCreateBookMutation()

  const handleImport = async (values: DirectoryFileEntry[]) => {
    await createBookMutation({
      paths: values.map((value) => value.path),
      collection: collection?.uuid,
    })
  }
  return (
    <>
      {collection && (
        <AddBooksModal
          isOpen={isAddBooksModalOpen}
          onClose={() => {
            setIsAddBooksModalOpen(false)
          }}
          collection={collection}
        />
      )}
      <UploadBooksModal
        isOpen={isUploadBooksModalOpen}
        onClose={() => {
          setIsUploadBooksModalOpen(false)
        }}
        collection={collection}
      />
      <ImportServerBooksModal
        isOpen={isImportBooksModalOpen}
        onClose={() => {
          setIsImportBooksModalOpen(false)
        }}
        importAction={handleImport}
      />
      <Menu shadow="sm">
        <Menu.Target>
          <Button
            variant={variant ?? "light"}
            {...(className && { className })}
            leftSection={<IconCirclePlus />}
          >
            Add books
          </Button>
        </Menu.Target>

        <Menu.Dropdown>
          <Menu.Item
            leftSection={<IconBookUpload />}
            onClick={() => {
              setIsUploadBooksModalOpen(true)
            }}
          >
            Upload books
          </Menu.Item>
          <Menu.Item
            leftSection={<IconFileImport />}
            onClick={() => {
              setIsImportBooksModalOpen(true)
            }}
          >
            Import books from server
          </Menu.Item>
          {collection && (
            <Menu.Item
              leftSection={<IconBooks />}
              onClick={() => {
                setIsAddBooksModalOpen(true)
              }}
            >
              Add from library
            </Menu.Item>
          )}
        </Menu.Dropdown>
      </Menu>
    </>
  )
}
