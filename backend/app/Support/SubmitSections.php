<?php

namespace App\Support;

use App\Models\AppSetting;

/** The sections of the app's Submit tab, each switched on or off by the admin. */
class SubmitSections
{
    /** key => name shown in the admin */
    public const ALL = [
        'entries' => 'Send an article or poem',
        'general' => 'Hindi literature / art / culture: articles and poems',
        'scholar_form' => 'Information Form',
    ];

    /** Off until the admin switches it on. */
    private const OFF_AT_FIRST = ['scholar_form'];

    public static function enabled(string $key): bool
    {
        // the general section is one of the ways to send an article or poem
        if ($key === 'general' && ! self::enabled('entries')) {
            return false;
        }

        return AppSetting::get('submit_'.$key, in_array($key, self::OFF_AT_FIRST, true) ? '0' : '1') === '1';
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
