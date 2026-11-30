<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

use function Laravel\Prompts\password;
use function Laravel\Prompts\text;

// Creates the single admin login, or changes its password: php artisan gagan:admin
Artisan::command('gagan:admin {email?}', function (?string $email = null) {
    $email ??= config('gagananchal.admin_email') ?: text('Admin email', required: true);
    $pass = password('New password (min 10 characters)', required: true,
        validate: fn (string $v) => strlen($v) < 10 ? 'Use at least 10 characters.' : null);

    $user = User::updateOrCreate(['email' => $email], ['name' => 'Gagananchal Admin', 'password' => Hash::make($pass)]);
    $this->info("Admin login ready: {$user->email}");
})->purpose('Create the admin login or change its password');
