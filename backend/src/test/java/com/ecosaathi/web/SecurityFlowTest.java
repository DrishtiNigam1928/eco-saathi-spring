package com.ecosaathi.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** End-to-end checks of who may call what (runs against an in-memory H2 database). */
@SpringBootTest
@AutoConfigureMockMvc
class SecurityFlowTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private String login(String body) throws Exception {
        String res = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode n = json.readTree(res);
        return n.get("token").asText();
    }

    @Test
    void healthAndDepartmentsArePublic() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ok"));
        mvc.perform(get("/api/departments")).andExpect(status().isOk())
                .andExpect(jsonPath("$.departments.length()").value(7));
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@eco.com\",\"password\":\"nope\",\"role\":\"superadmin\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void adminRoutesNeedTheRightRole() throws Exception {
        mvc.perform(get("/api/admin/admins")).andExpect(status().isUnauthorized());

        String citizen = login("{\"phone\":\"9000000099\",\"username\":\"Test Citizen\"}");
        mvc.perform(get("/api/admin/admins").header("Authorization", "Bearer " + citizen))
                .andExpect(status().isForbidden());

        String admin = login("{\"email\":\"admin@eco.com\",\"password\":\"123456\",\"role\":\"superadmin\"}");
        mvc.perform(get("/api/admin/admins").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void citizensCannotChangeStatusAndAnonymousCannotReport() throws Exception {
        String citizen = login("{\"phone\":\"9000000098\",\"username\":\"Another Citizen\"}");
        mvc.perform(patch("/api/issues/1/status").header("Authorization", "Bearer " + citizen)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"accepted\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/report")).andExpect(status().isUnauthorized());
        mvc.perform(delete("/api/issues/1/citizen-delete")).andExpect(status().isUnauthorized());
    }

    @Test
    void phoneFilterNeedsLoginAsThatCitizen() throws Exception {
        mvc.perform(get("/api/issues").param("phone", "9000000097")).andExpect(status().isForbidden());
        String citizen = login("{\"phone\":\"9000000097\",\"username\":\"Me\"}");
        mvc.perform(get("/api/issues").param("phone", "9000000097").header("Authorization", "Bearer " + citizen))
                .andExpect(status().isOk()).andExpect(jsonPath("$.count").value(0));
    }

    @Test
    void createAdminRequiresAStrongPassword() throws Exception {
        String admin = login("{\"email\":\"admin@eco.com\",\"password\":\"123456\",\"role\":\"superadmin\"}");
        mvc.perform(post("/api/admin/create-admin").header("Authorization", "Bearer " + admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"X\",\"email\":\"x@y.com\",\"password\":\"123\",\"department_id\":1}"))
                .andExpect(status().isBadRequest());
    }
}
