import { Button, Dialog, Portal } from "@chakra-ui/react";
import { useCallback, useRef } from "react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Asks the user to confirm an action. Controlled: the parent decides when it
 * is open. Escape and the cancel button call `onCancel`. As an alert dialog,
 * a click outside does nothing: the user has to answer.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  // Focus starts on the safe choice, as an alert dialog should.
  const cancelRef = useRef<HTMLButtonElement>(null);
  const initialFocus = useCallback(() => cancelRef.current, []);

  // The dialog stays on screen while it animates out; a second click on
  // confirm then must not confirm again.
  const handleConfirm = useCallback(() => {
    if (open) {
      onConfirm();
    }
  }, [open, onConfirm]);

  const handleOpenChange = useCallback(
    (details: Dialog.OpenChangeDetails) => {
      if (!details.open) {
        onCancel();
      }
    },
    [onCancel],
  );

  return (
    <Dialog.Root
      initialFocusEl={initialFocus}
      lazyMount={true}
      onOpenChange={handleOpenChange}
      open={open}
      role="alertdialog"
      unmountOnExit={true}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          {/* Drawn like the Composer: while open, it is where the User acts. */}
          <Dialog.Content
            borderRadius="l3"
            borderWidth="1.5px"
            boxShadow="hard"
          >
            <Dialog.Header>
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            {description === undefined ? null : (
              <Dialog.Body>
                <Dialog.Description>{description}</Dialog.Description>
              </Dialog.Body>
            )}
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild={true}>
                <Button ref={cancelRef} variant="outline">
                  {cancelLabel}
                </Button>
              </Dialog.ActionTrigger>
              <Button colorPalette="red" onClick={handleConfirm}>
                {confirmLabel}
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
