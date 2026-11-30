import { createContext, useCallback, useContext, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import Modal from './Modal.jsx'
import Button from './Button.jsx'

const ConfirmContext = createContext(null)

// const confirm = useConfirm(); if (await confirm({ title, message, danger: true })) { ... }
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null)

  const confirm = useCallback(
    (options) => new Promise((resolve) => setState({ ...options, resolve })),
    [],
  )
  const close = (value) => {
    state?.resolve(value)
    setState(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!state}
        onClose={() => close(false)}
        title={state?.title ?? 'Confirmer'}
        size="sm"
        footer={
          <>
            <Button onClick={() => close(false)}>Annuler</Button>
            <Button variant={state?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
              {state?.confirmLabel ?? 'Confirmer'}
            </Button>
          </>
        }
      >
        <div className="flex gap-4">
          {state?.danger && (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose-50">
              <AlertTriangle className="size-5 text-rose-600" />
            </div>
          )}
          <p className="text-sm text-slate-600">{state?.message}</p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export const useConfirm = () => useContext(ConfirmContext)
