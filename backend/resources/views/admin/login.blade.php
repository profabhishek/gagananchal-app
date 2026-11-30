<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Log in · Gagananchal App</title>
    <link rel="stylesheet" href="{{ asset('admin-assets/admin.css') }}?v=1">
</head>
<body>
<div class="login-wrap">
    <form class="login" method="post" action="{{ url('admin/login') }}">
        @csrf
        <h1>गगनांचल</h1>
        <p class="sub">App admin · ICCR</p>
        @if ($errors->any())
            <div class="errors">{{ $errors->first() }}</div>
        @endif
        <div class="field">
            <label for="email">Email</label>
            <input id="email" type="email" name="email" value="{{ old('email') }}" required autofocus autocomplete="username">
        </div>
        <div class="field mt">
            <label for="password">Password</label>
            <input id="password" type="password" name="password" required autocomplete="current-password">
        </div>
        <label class="check mt"><input type="checkbox" name="remember" value="1"> Keep me logged in</label>
        <button class="primary mt" type="submit" style="width:100%;justify-content:center">Log in</button>
    </form>
</div>
</body>
</html>
