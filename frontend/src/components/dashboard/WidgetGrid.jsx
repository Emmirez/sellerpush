import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { EyeOff, GripVertical } from 'lucide-react';
import { cn } from '../../utils/format.js';

function SortableItem({ id, wide, editing, onHide, children }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: !editing });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative min-w-0', wide && 'lg:col-span-2', isDragging && 'z-20 opacity-80', editing && 'rounded-3xl ring-2 ring-dashed ring-gold-500/40')}>
      {editing && (
        <div className="absolute end-3 top-3 z-10 flex gap-1.5">
          <button {...attributes} {...listeners} className="grid h-9 w-9 cursor-grab touch-none place-items-center rounded-xl bg-gold-500 text-ink-900 active:cursor-grabbing" aria-label={t('dash.dragToReorder')}><GripVertical className="h-4 w-4" /></button>
          <button onClick={() => onHide(id)} className="grid h-9 w-9 place-items-center rounded-xl bg-ink-700 text-sand-200 hover:text-loss" aria-label={t('dash.hideWidget')}><EyeOff className="h-4 w-4" /></button>
        </div>
      )}
      <div className={cn(editing && 'pointer-events-none select-none')}>{children}</div>
    </div>
  );
}

/** Drag-and-drop dashboard grid (mouse, touch and keyboard). */
export default function WidgetGrid({ order, widgets, editing, onReorder, onHide }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(order, order.indexOf(active.id), order.indexOf(over.id)));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order} strategy={rectSortingStrategy}>
        <div className="grid gap-5 lg:grid-cols-2">
          {order.map((id) => widgets[id] && (
            <SortableItem key={id} id={id} wide={widgets[id].wide} editing={editing} onHide={onHide}>{widgets[id].render()}</SortableItem>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
