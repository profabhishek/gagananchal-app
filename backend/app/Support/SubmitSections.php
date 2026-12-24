<?php

namespace App\Support;

use App\Models\AppSetting;

/** The two sections of the app's Submit tab, each switched on or off by the admin. */
class SubmitSections
{
    /** key => name shown in the admin */
    public const ALL = ['entries' => 'Send an article or poem', 'scholar_form' => 'Information Form'];

    public static function enabled(string $key): bool
    {
        return AppSetting::get('submit_'.$key, '1') === '1';
    }

    public static function set(string $key, bool $on): void
    {
        AppSetting::put('submit_'.$key, $on ? '1' : '0');
    }

    /** @return array<string, bool> */
    public static function states(): array
    {
        return array_map(fn (string $key) => self::enabled($key), array_combine(array_keys(self::ALL), array_keys(self::ALL)));
    }
}
