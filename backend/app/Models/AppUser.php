<?php

namespace App\Models;

use App\Support\Phone;
use Illuminate\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\HasApiTokens;

/** A reader who logged in with an e-mail OTP or Google. Accounts made before version 1.4 may have a mobile number instead. */
class AppUser extends Model implements AuthenticatableContract
{
    use Authenticatable;
    use HasApiTokens;

    /** Readers have no password or "remember me" column; they log in with an e-mail OTP or Google. */
    public function getRememberTokenName()
    {
        return '';
    }

    protected $fillable = [
        'name', 'email', 'phone', 'contact_phone', 'google_id', 'avatar_url', 'login_method', 'platform', 'app_version',
        'latitude', 'longitude', 'location_accuracy_m', 'city', 'state', 'country', 'country_code',
        'location_source', 'location_updated_at', 'ip', 'last_seen_at', 'comments_blocked_at',
    ];

    protected $hidden = ['google_id'];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'location_accuracy_m' => 'integer',
            'location_updated_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'comments_blocked_at' => 'datetime',
        ];
    }

    public function devices(): HasMany
    {
        return $this->hasMany(Device::class);
    }

    /** The name and number typed in any form of the app become the profile's, so every form starts with the newest. */
    public function useFormDetails(string $name, ?string $phone = null): void
    {
        $this->name = trim(preg_replace('/\s+/u', ' ', $name));
        if ($phone && $phone !== $this->phone) {
            $this->contact_phone = $phone;
        }
        $this->save();
    }

    /** The number typed in the last form, else the one an old account logged in with. */
    public function displayPhone(): ?string
    {
        return Phone::display($this->contact_phone ?: $this->phone);
    }

    public function loginLabel(): string
    {
        return ['google' => 'Google', 'email' => 'E-mail OTP'][$this->login_method] ?? 'Mobile OTP (old)';
    }

    public function locationLabel(): string
    {
        return implode(', ', array_filter([$this->city, $this->state, $this->country])) ?: '—';
    }

    public function mapUrl(): ?string
    {
        return ($this->latitude !== null && $this->longitude !== null)
            ? 'https://www.google.com/maps?q='.$this->latitude.','.$this->longitude
            : null;
    }

    /** Removes the account with its likes, comments, feedback, blocks, sessions and codes. Entries sent for publication stay, without the link. */
    public function erase(): void
    {
        DB::transaction(function () {
            $this->tokens()->delete();
            OtpCode::whereIn('identifier', array_filter([$this->phone, $this->email]))->delete();
            $this->delete();
        });
    }

    /** What the app receives about the logged-in user. */
    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->displayPhone(),
            'avatar_url' => $this->avatar_url,
            'login_method' => $this->login_method,
            'has_location' => $this->location_source === 'gps',
            'city' => $this->city,
            'state' => $this->state,
            'country' => $this->country,
        ];
    }
}
