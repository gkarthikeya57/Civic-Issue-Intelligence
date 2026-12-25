package com.civicintelligence;

import com.civicintelligence.entity.Role;
import com.civicintelligence.entity.User;
import com.civicintelligence.repository.RoleRepository;
import com.civicintelligence.repository.UserRepository;
import com.civicintelligence.service.MlClientService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CivicBackendIntegrationTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @MockBean private MlClientService mlClientService;

    private String adminToken;

    @BeforeEach
    void setup() throws Exception {
        Role citizenRole = roleRepository.findByName("ROLE_CITIZEN").orElseGet(() -> {
            Role r = new Role();
            r.setName("ROLE_CITIZEN");
            return roleRepository.save(r);
        });
        Role adminRole = roleRepository.findByName("ROLE_ADMIN").orElseGet(() -> {
            Role r = new Role();
            r.setName("ROLE_ADMIN");
            return roleRepository.save(r);
        });

        if (userRepository.findByEmail("testadmin@civic.local").isEmpty()) {
            User admin = new User();
            admin.setFullName("Test Admin");
            admin.setEmail("testadmin@civic.local");
            admin.setPasswordHash(passwordEncoder.encode("AdminPass123"));
            admin.setRole(adminRole);
            userRepository.save(admin);
        }

        String loginRes = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"testadmin@civic.local\",\"password\":\"AdminPass123\"}"))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();
        adminToken = objectMapper.readTree(loginRes).get("token").asText();

        when(mlClientService.predict(anyString())).thenReturn(Optional.of(Map.ofEntries(
            Map.entry("parent_category", "ROADS_AND_FOOTPATHS"),
            Map.entry("subcategory", "POTHOLE"),
            Map.entry("confidence", 0.89),
            Map.entry("subcategory_confidence", 0.81),
            Map.entry("confidence_tier", "HIGH_CONFIDENCE"),
            Map.entry("review_recommended", false),
            Map.entry("needs_clarification", false),
            Map.entry("in_scope", true),
            Map.entry("suggested_priority", "HIGH"),
            Map.entry("model_version", "1.0.0"),
            Map.entry("model_name", "tfidf_word_char_linear_svm"),
            Map.entry("top_alternatives", List.of()),
            Map.entry("explanation", "Mocked ML response for unit test")
        )));
        when(mlClientService.findDuplicates(anyString(), any(), any(), any(), any()))
            .thenReturn(Optional.of(Map.of("candidates", List.of())));
    }

    @Test
    void fullCitizenAndAdminLifecycleWithRbacAndAudit() throws Exception {
        // 1. Register citizen
        String regJson = mockMvc.perform(post("/api/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Priya Nair\",\"email\":\"priya@civic.local\",\"phone\":\"9999988888\",\"password\":\"Secret123\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("ROLE_CITIZEN"))
            .andReturn().getResponse().getContentAsString();
        String citizenToken = objectMapper.readTree(regJson).get("token").asText();

        // 2. Citizen cannot access admin endpoint
        mockMvc.perform(get("/api/v1/admin/complaints")
                .header("Authorization", "Bearer " + citizenToken))
            .andExpect(status().isForbidden());

        // 2b. Admin CAN access /api/v1/admin/complaints
        mockMvc.perform(get("/api/v1/admin/complaints")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.content").isArray());

        // 3. Citizen submits complaint -> triggers ML prediction & audit history
        String compJson = mockMvc.perform(post("/api/v1/complaints")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "title": "Deep pothole near Madhapur metro",
                      "description": "Deep pothole near Madhapur main road junction causing two-wheelers to skid.",
                      "locality": "Madhapur",
                      "latitude": 17.4483,
                      "longitude": 78.3915,
                      "locationPrecision": "OFFSET_PIN"
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("OPEN"))
            .andExpect(jsonPath("$.mlPrediction.predictedCategory").value("ROADS_AND_FOOTPATHS"))
            .andReturn().getResponse().getContentAsString();

        JsonNode compNode = objectMapper.readTree(compJson);
        long id = compNode.get("id").asLong();

        // 4. Admin moves OPEN -> IN_PROGRESS -> PENDING_USER_CONFIRMATION
        mockMvc.perform(patch("/api/v1/admin/complaints/" + id + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"IN_PROGRESS\",\"reason\":\"Dispatched road crew\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        mockMvc.perform(patch("/api/v1/admin/complaints/" + id + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"PENDING_USER_CONFIRMATION\",\"reason\":\"Pothole filled\",\"resolutionNote\":\"Asphalt patched\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PENDING_USER_CONFIRMATION"));

        // 5. Citizen confirms resolution -> RESOLVED, and cannot be reopened
        mockMvc.perform(post("/api/v1/complaints/" + id + "/action")
                .header("Authorization", "Bearer " + citizenToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"action\":\"CONFIRM_RESOLUTION\",\"reason\":\"Looks fixed\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("RESOLVED"))
            .andExpect(jsonPath("$.statusHistory.length()").value(4));

        mockMvc.perform(patch("/api/v1/admin/complaints/" + id + "/status")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"status\":\"IN_PROGRESS\",\"reason\":\"Reopen attempt\"}"))
            .andExpect(status().isBadRequest());
    }
}
