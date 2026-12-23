<?php

namespace App\Services;

use App\Models\AppSetting;

/** Stops comments with blocked words or links before they are shown. The admin edits the word list. */
class CommentFilter
{
    public const SETTING = 'blocked_words';

    public const DEFAULT_WORDS = "fuck\nshit\nbitch\nbastard\nasshole\nporn\nrape\nमादरचोद\nबहनचोद\nभोसड़ी\nचूतिया\nहरामी\nरंडी\nmadarchod\nbehenchod\nbhosdi\nchutiya\nharami\nrandi";

    /** @return 'words'|'link'|null why the comment is refused */
    public function problem(string $text): ?string
    {
        if (preg_match('~(https?://|www\.|\b[a-z0-9-]+\.(com|net|org|info|xyz|ru|cn|io|co|in|me|ly|biz|top)\b)~iu', $text)) {
            return 'link';
        }
        foreach ($this->words() as $w) {
            // whole words only; \pM keeps Hindi vowel signs part of the word
            if (preg_match('/(?<![\pL\pM\pN])'.preg_quote($w, '/').'(?![\pL\pM\pN])/iu', $text)) {
                return 'words';
            }
        }

        return null;
    }

    public function words(): array
    {
        $raw = AppSetting::get(self::SETTING, self::DEFAULT_WORDS);

        return array_values(array_unique(array_filter(array_map('trim', preg_split('/[\r\n,]+/u', (string) $raw)))));
    }
}
