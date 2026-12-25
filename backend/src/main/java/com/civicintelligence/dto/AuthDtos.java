package com.civicintelligence.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {
    public record RegisterRequest(
        @NotBlank @Size(min = 2, max = 120) String fullName,
        @NotBlank @Email String email,
        @Size(max = 30) String phone,
        @NotBlank @Size(min = 6, max = 100) String password
    ) {}

    public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password
    ) {}

    public record AuthResponse(
        String token,
        Long userId,
        String fullName,
        String email,
        String role
    ) {}

    public record UserProfileDto(
        Long id,
        String fullName,
        String email,
        String phone,
        String role,
        String createdAt
    ) {}

    public record UpdateProfileRequest(
        @NotBlank @Size(min = 2, max = 120) String fullName,
        @Size(max = 30) String phone
    ) {}
}
