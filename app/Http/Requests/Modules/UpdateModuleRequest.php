<?php

namespace App\Http\Requests\Modules;

use App\Models\Module;
use Illuminate\Validation\Rule;

class UpdateModuleRequest extends StoreModuleRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        /** @var Module|null $module */
        $module = $this->route('module');

        return [
            'code' => [
                'nullable',
                'string',
                'max:20',
                'regex:/^[A-Z0-9\-_]+$/',
                Rule::unique('modules', 'code')->ignore($module?->id),
            ],
            'name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('modules', 'name')
                    ->ignore($module?->id)
                    ->whereNull('deleted_at'),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
