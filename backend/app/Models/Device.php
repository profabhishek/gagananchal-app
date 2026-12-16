<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One app install (Android or iPhone), with or without a logged-in user or push token. */
class Device extends Model
{
    protected $fillable = [
        'install_id', 'app_user_id', 'push_token', 'platform', 'locale', 'app_version',
        'ip', 'city', 'state', 'country', 'country_code', 'first_seen_at', 'last_seen_at',
    ];

    protected function casts(): array
    {
        return ['last_seen_at' => 'datetime', 'first_seen_at' => 'datetime'];
    }

    public function appUser(): BelongsTo
    {
        return $this->belongsTo(AppUser::class);
    }

    public function locationLabel(): string
    {
        return implode(', ', array_filter([$this->city, $this->state, $this->country])) ?: '—';
    }
}
