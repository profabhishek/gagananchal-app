<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A reader chose not to see another reader's comments. */
class UserBlock extends Model
{
    protected $fillable = ['app_user_id', 'blocked_user_id'];

    public function blocked(): BelongsTo
    {
        return $this->belongsTo(AppUser::class, 'blocked_user_id');
    }
}
