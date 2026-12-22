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
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react';

export interface EditableStep {
    uid: string;
    instruction: string;
}

interface SortableStepRowProps {
    step: EditableStep;
    index: number;
    total: number;
    error?: string;
    onChange: (uid: string, value: string) => void;
    onMove: (index: number, direction: -1 | 1) => void;
    onRemove: (uid: string) => void;
}

function SortableStepRow({
    step,
    index,
    total,
    error,
    onChange,
    onMove,
    onRemove,
}: SortableStepRowProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: step.uid,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`flex items-start gap-2 rounded-lg border bg-white p-2.5 ${
                isDragging ? 'z-10 border-brand-400 shadow-sm' : 'border-slate-200'
            }`}
        >
            <button
                type="button"
                className="mt-1.5 shrink-0 cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing"
                title="Geser untuk ubah urutan"
                aria-label={`Geser langkah ${index + 1}`}
                {...attributes}
                {...listeners}
            >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="mt-1.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold tabular-nums text-slate-700">
                {index + 1}
            </span>

            <div className="min-w-0 flex-1">
                <textarea
                    rows={2}
                    placeholder={`Tuliskan langkah reproduksi ke-${index + 1}...`}
                    value={step.instruction}
                    onChange={(e) => onChange(step.uid, e.target.value)}
                    className="block w-full resize-y rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                />
                {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
            </div>

            <div className="mt-1 flex shrink-0 flex-col gap-0.5 sm:flex-row">
                <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onMove(index, -1)}
                    className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    title="Naikkan"
                    aria-label={`Naikkan langkah ${index + 1}`}
                >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    disabled={index === total - 1}
                    onClick={() => onMove(index, 1)}
                    className="rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    title="Turunkan"
                    aria-label={`Turunkan langkah ${index + 1}`}
                >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                    type="button"
                    onClick={() => onRemove(step.uid)}
                    className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    title="Hapus langkah"
                    aria-label={`Hapus langkah ${index + 1}`}
                >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
            </div>
        </div>
    );
}

interface BugStepBuilderProps {
    steps: EditableStep[];
    errors?: Record<string, string>;
    onChange: (steps: EditableStep[]) => void;
}

let stepUidCounter = 1;
export function createStepUid(): string {
    return `step-${Date.now()}-${stepUidCounter++}`;
}

export function BugStepBuilder({ steps, errors = {}, onChange }: BugStepBuilderProps) {
    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    function handleAdd() {
        onChange([...steps, { uid: createStepUid(), instruction: '' }]);
    }

    function handleUpdate(uid: string, value: string) {
        onChange(steps.map((s) => (s.uid === uid ? { ...s, instruction: value } : s)));
    }

    function handleRemove(uid: string) {
        onChange(steps.filter((s) => s.uid !== uid));
    }

    function handleMove(index: number, direction: -1 | 1) {
        const target = index + direction;
        if (target < 0 || target >= steps.length) return;
        onChange(arrayMove(steps, index, target));
    }

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIndex = steps.findIndex((s) => s.uid === active.id);
        const newIndex = steps.findIndex((s) => s.uid === over.id);
        if (oldIndex === -1 || newIndex === -1) return;
        onChange(arrayMove(steps, oldIndex, newIndex));
    }

    return (
        <div className="space-y-3">
            {steps.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-sm text-slate-500">
                    Belum ada langkah reproduksi. Klik tombol di bawah untuk menambah langkah.
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={steps.map((s) => s.uid)}
                        strategy={verticalListSortingStrategy}
                    >
                        <div className="space-y-2">
                            {steps.map((step, index) => (
                                <SortableStepRow
                                    key={step.uid}
                                    step={step}
                                    index={index}
                                    total={steps.length}
                                    error={errors[`steps.${index}.instruction`]}
                                    onChange={handleUpdate}
                                    onMove={handleMove}
                                    onRemove={handleRemove}
                                />
                            ))}
                        </div>
                    </SortableContext>
                </DndContext>
            )}

            <button
                type="button"
                onClick={handleAdd}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Langkah</span>
            </button>
        </div>
    );
}
