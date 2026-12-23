<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A reader's comment on an issue or a "Smriti" entry. Shown at once; hidden by the admin or after several reports. */
class IssueComment extends Model
{
    public const REASONS = ['abuse', 'spam', 'hate', 'sexual', 'other'];

    protected $fillable = ['issue_id', 'app_user_id', 'body', 'status', 'hidden_reason', 'is_reviewed', 'ip'];

    protected function casts(): array
    {
        return ['is_reviewed' => 'boolean'];
    }

    public function issue(): BelongsTo
    {
        return $this->belongsTo(Issue::class);
    }

    public function appUser(): BelongsTo
    {
        return $this->belongsTo(AppUser::class);
    }

    public function reports(): HasMany
    {
        return $this->hasMany(CommentReport::class);
    }

    public function scopeVisible(Builder $q): Builder
    {
        return $q->where('status', 'visible');
    }

    public function toApi(?int $viewerId): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            'user_id' => $this->app_user_id,
            'name' => $this->appUser?->name,
            'mine' => $viewerId !== null && $viewerId === $this->app_user_id,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
