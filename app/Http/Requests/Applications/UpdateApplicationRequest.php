<?php

namespace App\Http\Requests\Applications;

use App\Models\Application;
use Illuminate\Validation\Rule;

class UpdateApplicationRequest extends StoreApplicationRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        /** @var Application|null $application */
        $application = $this->route('application');

        return [
            'module_id' => [
                'required',
                'integer',
                Rule::exists('modules', 'id')->whereNull('deleted_at'),
            ],
            'code' => [
                'nullable',
                'string',
                'max:40',
                'regex:/^[A-Z0-9\-_]+$/',
                Rule::unique('applications', 'code')->ignore($application?->id),
            ],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'website_url' => ['nullable', 'string', 'url:http,https', 'max:255'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
