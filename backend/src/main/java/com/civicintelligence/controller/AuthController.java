package com.civicintelligence.controller;

import com.civicintelligence.dto.AuthDtos.*;
import com.civicintelligence.entity.Role;
import com.civicintelligence.entity.User;
import com.civicintelligence.exception.ApiException;
import com.civicintelligence.repository.RoleRepository;
import com.civicintelligence.repository.UserRepository;
import com.civicintelligence.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class AuthController {
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(
        UserRepository userRepository,
        RoleRepository roleRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        if (userRepository.existsByEmail(req.email().trim().toLowerCase())) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        Role citizenRole = roleRepository.findByName("ROLE_CITIZEN")
            .orElseThrow(() -> new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Citizen role missing"));

        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setPhone(req.phone() != null ? req.phone().trim() : null);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(citizenRole);
        User saved = userRepository.save(user);

        String token = jwtService.generateToken(saved.getId(), saved.getEmail(), citizenRole.getName());
        return new AuthResponse(token, saved.getId(), saved.getFullName(), saved.getEmail(), citizenRole.getName());
    }

    @PostMapping("/auth/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        User user = userRepository.findByEmail(req.email().trim().toLowerCase())
            .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        String role = user.getRole().getName();
        String token = jwtService.generateToken(user.getId(), user.getEmail(), role);
        return new AuthResponse(token, user.getId(), user.getFullName(), user.getEmail(), role);
    }

    @GetMapping("/profile")
    public UserProfileDto getProfile(Authentication auth) {
        User user = userRepository.findByEmail(auth.getName())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        return new UserProfileDto(
            user.getId(),
            user.getFullName(),
            user.getEmail(),
            user.getPhone(),
            user.getRole().getName(),
            user.getCreatedAt().toString()
        );
    }

    @PutMapping("/profile")
    public UserProfileDto updateProfile(Authentication auth, @Valid @RequestBody UpdateProfileRequest req) {
        User user = userRepository.findByEmail(auth.getName())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone() != null ? req.phone().trim() : null);
        User saved = userRepository.save(user);
        return new UserProfileDto(
            saved.getId(),
            saved.getFullName(),
            saved.getEmail(),
            saved.getPhone(),
            saved.getRole().getName(),
            saved.getCreatedAt().toString()
        );
    }
}
