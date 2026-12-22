import {
    DndContext,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import type { OrderedModuleItem } from './types';

interface SortableModuleRowProps {
    item: OrderedModuleItem;
    index: number;
    total: number;
    onMove: (index: number, direction: -1 | 1) => void;
}

function SortableModuleRow({ item, index, total, onMove }: SortableModuleRowProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: item.module_id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`flex items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-sm ${
                isDragging ? 'z-10 border-brand-400 shadow-sm' : 'border-slate-200'
            }`}
        >
            <div className="flex min-w-0 items-center gap-2">
                <button
                    type="button"
                    className="cursor-grab rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
                    aria-label={`Geser modul ${item.module_name}`}
                    {...attributes}
                    {...listeners}
                >
                    <GripVertical className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold tabular-nums text-slate-600">
                    {index + 1}
                </span>
                <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{item.module_name}</p>
                    <p className="truncate text-[11px] text-slate-400">
                        {item.application_name} · {item.bug_count} bug
                    </p>
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
                <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onMove(index, -1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label={`Naikkan ${item.module_name}`}
                >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    disabled={index === total - 1}
                    onClick={() => onMove(index, 1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label={`Turunkan ${item.module_name}`}
                >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}

interface ModuleOrderListProps {
    modules: OrderedModuleItem[];
    onChange: (orderedIds: number[]) => void;
}

export function ModuleOrderList({ modules, onChange }: ModuleOrderListProps) {
    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    if (modules.length === 0) {
        return (
            <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-center text-xs text-slate-500">
                Belum ada modul dalam pilihan bug saat ini.
            </p>
        );
    }

    function handleMove(index: number, direction: -1 | 1) {
        const target = index + direction;
        if (target < 0 || target >= modules.length) return;
        const next = arrayMove(modules, index, target);
        onChange(next.map((m) => m.module_id));
    }

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIndex = modules.findIndex((m) => m.module_id === active.id);
        const newIndex = modules.findIndex((m) => m.module_id === over.id);
        if (oldIndex === -1 || newIndex === -1) return;
        const next = arrayMove(modules, oldIndex, newIndex);
        onChange(next.map((m) => m.module_id));
    }

    return (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext
                items={modules.map((m) => m.module_id)}
                strategy={verticalListSortingStrategy}
            >
                <div className="space-y-2">
                    {modules.map((item, index) => (
                        <SortableModuleRow
                            key={item.module_id}
                            item={item}
                            index={index}
                            total={modules.length}
                            onMove={handleMove}
                        />
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    );
}
