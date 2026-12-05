import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { useTemplateItems, useTemplateMutations } from '../../hooks/useTemplates';
import { useUrlDialog } from '../../hooks/useUrlDialog';
import { FoodPicker } from '../Today/AddFoodSheet';

/** Edit one template: remove items or add foods (search, recent, favourites). */
export function TemplateEditor({
  templateId,
  name,
  dietType,
  userId,
  hideKcal,
  onClose,
}: {
  templateId: string | null;
  name: string;
  dietType: string;
  userId: string;
  hideKcal: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const items = useTemplateItems(templateId);
  const { addItem, removeItem } = useTemplateMutations();
  // ?tsheet=add keeps the food picker open across a reload.
  const url = useUrlDialog();
  const adding = url.params.get('tsheet') === 'add';
  const setAdding = (on: boolean) =>
    on ? url.open({ tsheet: 'add' }) : url.close(['tsheet', 'ftab', 'q']);
  const fail = () => toast.show("Couldn't save. Check internet and try again.", 'error');

  const close = () => {
    onClose();
  };

  return (
    <BottomSheet open={templateId !== null} onClose={close} title={adding ? 'Add food' : name}>
      {templateId !== null &&
        (adding ? (
          <FoodPicker
            dietType={dietType}
            userId={userId}
            hideKcal={hideKcal}
            submitLabel="Add to template"
            onPick={(food, c) => {
              addItem.mutate(
                {
                  id: crypto.randomUUID(),
                  template_id: templateId,
                  food_id: food.kind === 'food' ? food.id : null,
                  user_food_id: food.kind === 'user' ? food.id : null,
                  qty: c.qty,
                  unit: c.unit,
                  grams: c.grams,
                },
                { onError: fail },
              );
              setAdding(false);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            {items.isError && (
              <p className="text-danger">Couldn't load. Check internet and try again.</p>
            )}
            {items.data && items.data.length === 0 && (
              <p className="text-sm text-muted dark:text-muted-dark">
                No foods in this template yet.
              </p>
            )}
            <ul aria-label="Template foods">
              {(items.data ?? []).map(({ item, food }) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 border-t border-muted/20 py-1 first:border-t-0"
                >
                  <span className="min-w-0">
                    <span className="block truncate">
                      {food?.name ?? 'Food no longer available'}
                    </span>
                    <span className="text-sm text-muted dark:text-muted-dark">
                      {item.qty} {item.unit}
                    </span>
                  </span>
                  <Button
                    variant="ghost"
                    aria-label={`Remove ${food?.name ?? 'food'} from template`}
                    onClick={() => removeItem.mutate(item.id, { onError: fail })}
                  >
                    ✕
                  </Button>
                </li>
              ))}
            </ul>
            <Button variant="secondary" onClick={() => setAdding(true)}>
              Add food
            </Button>
            <Button onClick={close}>Done</Button>
          </div>
        ))}
    </BottomSheet>
  );
}
