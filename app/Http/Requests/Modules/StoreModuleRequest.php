<?php

namespace App\Http\Requests\Modules;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreModuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $code = is_string($this->code) ? strtoupper(trim($this->code)) : $this->code;
        $this->merge([
            'code' => $code === '' ? null : $code,
            'name' => is_string($this->name) ? trim($this->name) : $this->name,
            'description' => is_string($this->description) && trim($this->description) === ''
                ? null
                : $this->description,
            'notes' => is_string($this->notes) && trim($this->notes) === ''
                ? null
                : $this->notes,
        ]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'code' => [
                'nullable',
                'string',
                'max:20',
                'regex:/^[A-Z0-9\-_]+$/',
                Rule::unique('modules', 'code'),
            ],
            'name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('modules', 'name')->whereNull('deleted_at'),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'code.max' => 'Kode modul maksimal 20 karakter.',
            'code.regex' => 'Kode modul hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).',
            'code.unique' => 'Kode modul sudah digunakan.',
            'name.required' => 'Nama modul wajib diisi.',
            'name.max' => 'Nama modul maksimal 150 karakter.',
            'name.unique' => 'Nama modul sudah ada.',
        ];
    }
}
